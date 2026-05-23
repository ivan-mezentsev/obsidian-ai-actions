import { App, Modal, Setting } from "obsidian";
import {
	selectionDictionary,
	locationDictionary,
	getAvailableModelsWithPluginAIProviders,
	Selection,
	Location,
} from "../action";
import type { UserAction } from "../action";
import { DeletionModal } from "./deletion";
import AIEditor from "src/main";
import { FilterableDropdown } from "../components/FilterableDropdown";
import type { FilterableDropdownOption } from "../components/FilterableDropdown";
import {
	DEFAULT_REASONING_EFFORT,
	getReasoningEffortDictionary,
} from "../llm/reasoning_effort";
import type { ReasoningEffort } from "../llm/reasoning_effort";

export class ActionEditModal extends Modal {
	action: UserAction;
	plugin: AIEditor;
	onSave: (userAction: UserAction) => Promise<void>;
	onDelete?: () => void;
	private modelDropdown?: FilterableDropdown;

	constructor(
		app: App,
		plugin: AIEditor,
		user_action: UserAction,
		onSave: (userAction: UserAction) => Promise<void>,
		onDelete?: () => void
	) {
		super(app);
		this.plugin = plugin;
		this.action = JSON.parse(JSON.stringify(user_action)) as UserAction;
		this.onSave = onSave;
		this.onDelete = onDelete;
	}
	onOpen() {
		void this.renderContent();
	}

	private async renderContent(): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h1", { text: "Edit action" });

		this.createTextSetting(
			contentEl,
			"Action name",
			"",
			this.action.name,
			value => {
				this.action.name = value;
				return Promise.resolve();
			}
		);

		new Setting(contentEl)
			.setName("LLM")
			.setDesc("The large language model to use for this action")
			.addButton(button => {
				// This is a placeholder button that we'll replace with our custom dropdown
				button.setButtonText("Select model");
				button.onClick(() => {
					// This will be replaced by our custom dropdown functionality
				});
			});

		// Replace the button with our custom filterable dropdown
		const modelSetting = contentEl.lastElementChild as HTMLElement;
		const modelSettingControl = modelSetting.querySelector(
			".setting-item-control"
		) as HTMLElement;
		modelSettingControl.empty();

		const availableModels = await getAvailableModelsWithPluginAIProviders(
			this.plugin.settings
		);
		if (availableModels.length === 0) {
			const noModelsText = modelSettingControl.createDiv({
				cls: "ai-actions-no-models-text",
			});
			noModelsText.textContent = "No models configured";
		} else {
			// Create options for the filterable dropdown
			const options: FilterableDropdownOption[] = availableModels.map(
				model => {
					let providerName = "Unknown provider";

					// Handle plugin AI providers
					if (model.id.startsWith("plugin_ai_providers_")) {
						// For plugin AI providers, the name already includes provider info
						providerName = "Plugin AI Providers";
					} else {
						// For internal providers, find by providerId
						const provider =
							this.plugin.settings.aiProviders.providers.find(
								p => p.id === model.providerId
							);
						providerName = provider
							? provider.name
							: "Unknown provider";
					}

					// Use a better format for long names with line break
					const displayName = `${model.name}\n(${providerName})`;
					return {
						value: model.id,
						label: displayName,
						model: model,
					};
				}
			);

			// Set current value or default to first model
			const currentModelId = this.action.model || availableModels[0].id;

			// Create the filterable dropdown
			this.modelDropdown = new FilterableDropdown(
				modelSettingControl,
				options,
				currentModelId,
				value => {
					this.action.model = value;
				}
			);
		}

		this.createTextSetting(
			contentEl,
			"Prompt",
			"Prompt for LLM to process your input",
			this.action.prompt,
			value => {
				this.action.prompt = value;
				return Promise.resolve();
			}
		);
		this.createTextSetting(
			contentEl,
			"Output format",
			"Format your LLM output. Use {{result}} as placeholder.",
			this.action.format,
			value => {
				this.action.format = value;
				return Promise.resolve();
			}
		);

		new Setting(contentEl)
			.setName("Temperature")
			.setDesc(
				"Controls randomness in AI responses. Higher values make output more creative, lower values more focused."
			)
			.addDropdown(dropdown => {
				const temperatureOptions = {
					none: "None",
					"0.2": "Low",
					"0.7": "Medium",
					"1": "Max",
				};

				dropdown.addOptions(temperatureOptions);

				// Set current value or default to "none"
				let currentValue = "none";
				if (this.action.temperature !== undefined) {
					if (this.action.temperature === 0.2) currentValue = "0.2";
					else if (this.action.temperature === 0.7)
						currentValue = "0.7";
					else if (this.action.temperature === 1) currentValue = "1";
				}

				dropdown.setValue(currentValue);
				dropdown.onChange(value => {
					if (value === "none") {
						this.action.temperature = undefined;
					} else {
						this.action.temperature = parseFloat(value);
					}
				});
			});

		new Setting(contentEl)
			.setName("Reasoning effort")
			.setDesc("Controls reasoning depth for providers that support it.")
			.addDropdown(dropdown => {
				dropdown
					.addOptions(getReasoningEffortDictionary())
					.setValue(
						this.action.reasoningEffort ?? DEFAULT_REASONING_EFFORT
					)
					.onChange(value => {
						this.action.reasoningEffort = value as ReasoningEffort;
					});
			});

		new Setting(contentEl)
			.setName("Show modal window")
			.setDesc("Display window with results")
			.addToggle(toggle => {
				toggle
					.setValue(this.action.showModalWindow ?? true)
					.onChange(value => {
						this.action.showModalWindow = value;
					});
			});

		new Setting(contentEl)
			.setName("Input selection")
			.setDesc("What input should be sent to the model?")
			.addDropdown(dropdown => {
				if (this.action.sel == undefined) {
					this.action.sel = Selection.ALL;
				}
				dropdown
					.addOptions(selectionDictionary())
					.setValue(this.action.sel.toString())
					.onChange(value => {
						this.action.sel = value as Selection;
					});
			});
		new Setting(contentEl)
			.setName("Output location")
			.setDesc(
				"Where do you to put the generated output after formatting?"
			)
			.addDropdown(dropdown => {
				if (this.action.loc == undefined) {
					this.action.loc = Location.INSERT_HEAD;
				}
				dropdown
					.addOptions(locationDictionary())
					.setValue(this.action.loc)
					.onChange(value => {
						this.action.loc = value as Location;
						void this.renderContent();
					});
			});
		if (this.action.loc == Location.APPEND_TO_FILE) {
			new Setting(contentEl)
				.setName("File name")
				.setDesc("File name to append to")
				.addText(text => {
					text.setPlaceholder("Enter file name")
						.setValue(this.action.locationExtra?.fileName || "")
						.onChange(value => {
							this.action.locationExtra = {
								fileName: value,
							};
						});
				});
		}

		new Setting(contentEl)
			.addButton(button => {
				if (this.onDelete) {
					let onDelete = this.onDelete;
					button
						.setButtonText("Delete")
						.setWarning()
						.onClick(() => {
							new DeletionModal(this.app, () => {
								onDelete();
								this.close();
							}).open();
						});
				} else {
					button.setButtonText("Cancel").onClick(() => {
						this.close();
					});
				}
			})
			.addButton(button => {
				button
					.setButtonText("Save")
					.setCta()
					.onClick(async () => {
						await this.onSave(this.action);
						this.close();
					});
			});
	}

	onClose() {
		// Clean up the filterable dropdown
		if (this.modelDropdown) {
			this.modelDropdown.destroy();
			this.modelDropdown = undefined;
		}

		let { contentEl } = this;
		contentEl.empty();
	}

	createTextSetting(
		containerEl: HTMLElement,
		name: string,
		desc: string,
		value: string,
		onSave: (newValue: string) => Promise<void>
	): void {
		new Setting(containerEl)
			.setName(name)
			.setDesc(desc)
			.addTextArea(text => {
				text.setValue(value).onChange(async newValue => {
					await onSave(newValue);
				});
			});
	}
}
