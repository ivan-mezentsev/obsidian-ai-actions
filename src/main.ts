import { Editor, MarkdownView, Plugin } from "obsidian";
import { AIEditorSettingTab } from "src/settings";
import type { AIEditorSettings } from "src/settings";
import { DEFAULT_ACTIONS } from "src/preset";
import { Selection, Location } from "./action";
import type { UserAction } from "./action";
import { ActionHandler } from "./handler";
import { QuickPromptManager } from "./quick-prompt-manager";
import { ActionResultManager } from "./action-result-manager";
import { ModalBoxManager } from "./modal-box-manager";
import { spinnerEditorExtension } from "./spinnerPlugin";
import { initAI } from "@obsidian-ai-providers/sdk";
import type { AIProvider, AIProviderType } from "./types";
import {
	DEFAULT_REASONING_EFFORT,
	isReasoningEffort,
} from "./llm/reasoning_effort";

const DEFAULT_SETTINGS: AIEditorSettings = {
	customActions: DEFAULT_ACTIONS,
	quickPrompt: {
		name: "Quick Prompt",
		prompt: "You are an AI assistant that follows instruction extremely well. Help as much as you can. Answer only content and nothing else, no introductory words, only substance.",
		sel: Selection.CURSOR,
		loc: Location.REPLACE_CURRENT,
		format: "{{result}}",
		model: "",
		temperature: undefined,
		showModalWindow: true,
		reasoningEffort: DEFAULT_REASONING_EFFORT,
	},
	// New provider-based settings
	aiProviders: {
		providers: [],
		models: [],
		usePluginAIProviders: false,
	},
	useNativeFetch: false,
	developmentMode: false,
};

export default class AIEditor extends Plugin {
	settings: AIEditorSettings;
	quickPromptManager: QuickPromptManager;
	actionResultManager: ActionResultManager;
	modalManager: ModalBoxManager;

	registerActions() {
		let actions = this.settings.customActions;
		let handler = new ActionHandler(this.settings, this);
		actions.forEach((action, i) => {
			this.addCommand({
				// When user edit the settings, this method is called to updated command.
				// Use index as id to avoid creating duplicates
				id: `user-action-${i}`,
				name: action.name,
				editorCallback: (editor: Editor, view: MarkdownView) => {
					void handler.process(
						this.app,
						this.settings,
						action,
						editor,
						view
					);
				},
			});
		});

		// Register Quick Prompt command
		this.addCommand({
			id: "quick-prompt",
			name: this.settings.quickPrompt.name,
			editorCallback: (editor: Editor, view: MarkdownView) => {
				void this.quickPromptManager.showQuickPrompt(editor, view);
			},
		});
	}

	onload() {
		void initAI(
			this.app,
			this,
			async () => {
				await this.loadSettings();

				// Initialize QuickPromptManager
				this.quickPromptManager = new QuickPromptManager(this);

				// Initialize ActionResultManager
				this.actionResultManager = new ActionResultManager(this);

				// Initialize ModalManager
				this.modalManager = new ModalBoxManager(this);

				this.addCommand({
					id: "reload",
					name: "Reload actions",
					callback: () => {
						this.registerActions();
					},
				});
				this.registerActions();

				// Register the spinner plugin for loading animations
				this.registerEditorExtension(spinnerEditorExtension);

				// This adds a settings tab so the user can configure various aspects of the plugin
				this.addSettingTab(new AIEditorSettingTab(this.app, this));
				this.initializeDefaultModels();
			},
			{ disableFallback: true }
		);
	}

	onunload() {
		if (this.quickPromptManager) {
			this.quickPromptManager.destroy();
		}
		if (this.actionResultManager) {
			this.actionResultManager.destroy();
		}
	}

	async loadSettings() {
		const loadedData = (await this.loadData()) as unknown;
		const loadedSettings: Partial<AIEditorSettings> =
			loadedData && typeof loadedData === "object"
				? (loadedData as Partial<AIEditorSettings>)
				: {};
		this.settings = Object.assign({}, DEFAULT_SETTINGS, loadedSettings);

		// Ensure aiProviders is properly initialized
		if (!this.settings.aiProviders) {
			this.settings.aiProviders = {
				providers: [],
				models: [],
				usePluginAIProviders: false,
			};
		}
		if (!this.settings.aiProviders.providers) {
			this.settings.aiProviders.providers = [];
		}
		if (!this.settings.aiProviders.models) {
			this.settings.aiProviders.models = [];
		}
		if (this.settings.aiProviders.usePluginAIProviders === undefined) {
			this.settings.aiProviders.usePluginAIProviders = false;
		}

		let migrationNeeded = false;

		if (removeLegacyMaxOutputTokens(this.settings.quickPrompt)) {
			migrationNeeded = true;
		}

		if (migrateReasoningEffort(this.settings.quickPrompt)) {
			migrationNeeded = true;
		}

		this.settings.customActions.forEach(action => {
			if (removeLegacyMaxOutputTokens(action)) {
				migrationNeeded = true;
			}

			if (migrateReasoningEffort(action)) {
				migrationNeeded = true;
			}
		});

		// Migrate existing models to add systemPromptSupport
		if (this.settings.aiProviders.models) {
			const legacyOpenAIResponsesProviderIds = new Set<string>();

			this.settings.aiProviders.providers.forEach(provider => {
				const legacyProvider = provider as Omit<AIProvider, "type"> & {
					type: AIProviderType | "openai_responses";
				};

				if (legacyProvider.type === "openai_responses") {
					legacyOpenAIResponsesProviderIds.add(provider.id);
					provider.type = "openai";
					if (provider.name === "OpenAI Responses") {
						provider.name = "OpenAI";
					}
					migrationNeeded = true;
				}

				if (
					provider.type === "openai" &&
					provider.name === "OpenAI Completions"
				) {
					provider.name = "OpenAI";
					migrationNeeded = true;
				}
			});

			this.settings.aiProviders.models.forEach(model => {
				if (model.systemPromptSupport === undefined) {
					model.systemPromptSupport = true;
					migrationNeeded = true;
				}

				if (model.openAIRequestMode === undefined) {
					model.openAIRequestMode = "completions";
					migrationNeeded = true;
				}

				if (
					legacyOpenAIResponsesProviderIds.has(model.providerId) &&
					model.openAIRequestMode !== "responses"
				) {
					model.openAIRequestMode = "responses";
					migrationNeeded = true;
				}

				if (model.temperatureSupported === undefined) {
					model.temperatureSupported = true;
					migrationNeeded = true;
				}

				if (model.reasoningSummarySupported === undefined) {
					model.reasoningSummarySupported = true;
					migrationNeeded = true;
				}
			});

			// Save settings if migration was needed
			if (migrationNeeded) {
				await this.saveSettings();
			}
		}
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	// Initialize default models for preset actions if no models are configured
	private initializeDefaultModels() {
		const availableModels = this.settings.aiProviders?.models || [];
		if (availableModels.length === 0) {
			return; // No models configured, actions will show "No models configured"
		}

		const defaultModelId = availableModels[0].id;

		// Update preset actions with first available model if they don't have one
		this.settings.customActions.forEach(action => {
			if (!action.model || action.model === "") {
				action.model = defaultModelId;
			}
		});

		// Update quick prompt with first available model if it doesn't have one
		if (
			!this.settings.quickPrompt.model ||
			this.settings.quickPrompt.model === ""
		) {
			this.settings.quickPrompt.model = defaultModelId;
		}
	}
}

function removeLegacyMaxOutputTokens(action: UserAction): boolean {
	const legacyAction = action as UserAction & {
		maxOutputTokens?: number;
	};

	if (
		!Object.prototype.hasOwnProperty.call(legacyAction, "maxOutputTokens")
	) {
		return false;
	}

	delete legacyAction.maxOutputTokens;
	return true;
}

function migrateReasoningEffort(action: UserAction): boolean {
	const legacyAction = action as Omit<UserAction, "reasoningEffort"> & {
		reasoningEffort?: unknown;
	};

	if (
		!Object.prototype.hasOwnProperty.call(legacyAction, "reasoningEffort")
	) {
		action.reasoningEffort = DEFAULT_REASONING_EFFORT;
		return true;
	}

	if (legacyAction.reasoningEffort === "nono") {
		action.reasoningEffort = "none";
		return true;
	}

	if (!isReasoningEffort(legacyAction.reasoningEffort)) {
		throw new Error(
			`Unsupported reasoning effort in settings: ${String(legacyAction.reasoningEffort)}`
		);
	}

	return false;
}
