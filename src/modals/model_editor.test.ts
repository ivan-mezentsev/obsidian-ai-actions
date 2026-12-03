import { App, Plugin } from "obsidian";
import AIEditor from "../main";
import type { AIProvider } from "../types";
import { ModelEditModal } from "./model_editor";

jest.mock("../main", () => ({ __esModule: true, default: Plugin }));

it("keeps the API model field editable before fetching or after an empty response", () => {
	const app = new App();
	const plugin = new AIEditor(app, {
		id: "ai-actions",
		name: "AI Actions",
		author: "",
		description: "",
		version: "1.0.0",
		minAppVersion: "1.13.0",
	});
	const provider: AIProvider = { id: "local", type: "openai", name: "Local" };
	const modal = new ModelEditModal(
		app,
		plugin,
		{
			id: "local-model",
			name: "Custom",
			modelName: "",
			providerId: provider.id,
		},
		[provider],
		jest.fn()
	);
	const { contentEl } = modal;
	Object.assign(contentEl, {
		empty: () => contentEl.replaceChildren(),
		createEl: (tag: string) =>
			contentEl.appendChild(document.createElement(tag)),
	});
	for (const availableModels of [undefined, []]) {
		provider.availableModels = availableModels;
		modal.onOpen();
		const field = contentEl.querySelectorAll("input").item(1);
		expect(field.readOnly).toBe(false);
		field.value = availableModels ? "another/model" : "my/model";
		field.dispatchEvent(new Event("input"));
		expect(modal.model.modelName).toBe(field.value);
		expect(modal.model.name).toBe("Custom");
		modal.onClose();
	}
	provider.availableModels = ["listed/model"];
	modal.onOpen();
	expect(
		contentEl.querySelector<HTMLInputElement>(
			".ai-actions-filterable-dropdown-input"
		)?.value
	).toBe("another/model");
	modal.onClose();
});
