import { AbstractInputSuggest, TextComponent } from "obsidian";
import type { App } from "obsidian";

export interface FilterableDropdownOption {
	value: string;
	label: string;
}

export class FilterableDropdown extends AbstractInputSuggest<FilterableDropdownOption> {
	private readonly dropdownEl: HTMLElement;
	private selectedValue: string;
	private selectedLabel: string;
	private editing = false;

	constructor(
		app: App,
		containerEl: HTMLElement,
		private readonly options: FilterableDropdownOption[],
		selectedValue: string,
		private readonly onChange: (value: string) => void
	) {
		const dropdownEl = containerEl.createDiv(
			"ai-actions-filterable-dropdown"
		);
		const text = new TextComponent(dropdownEl).setPlaceholder(
			"Search models..."
		);
		const { inputEl } = text;
		inputEl.classList.add("ai-actions-filterable-dropdown-input");
		inputEl.autocomplete = "off";
		inputEl.setAttribute("autocorrect", "off");
		inputEl.autocapitalize = "off";
		inputEl.spellcheck = false;
		super(app, inputEl);
		text.onChange(() => {
			this.editing = true;
		});
		this.dropdownEl = dropdownEl;
		this.limit = 0;
		this.setSelectedValue(selectedValue);
		dropdownEl.createDiv("ai-actions-filterable-dropdown-arrow");
		inputEl.addEventListener("focus", () => inputEl.select());
		inputEl.addEventListener("blur", () => this.restoreSelection());
	}

	protected override getSuggestions(
		query: string
	): FilterableDropdownOption[] {
		if (!this.editing && query === this.selectedLabel) return this.options;
		const filter = query.trim().toLowerCase();
		return this.options.filter(option =>
			option.label.toLowerCase().includes(filter)
		);
	}

	override renderSuggestion(
		option: FilterableDropdownOption,
		el: HTMLElement
	): void {
		el.classList.add("ai-actions-filterable-dropdown-option");
		el.classList.toggle(
			"ai-actions-current-model",
			option.value === this.selectedValue
		);
		el.textContent = option.label;
	}

	override selectSuggestion(option: FilterableDropdownOption): void {
		this.setSelectedValue(option.value);
		this.close();
		this.onChange(option.value);
	}

	setSelectedValue(value: string): void {
		this.selectedValue = value;
		const label =
			this.options.find(option => option.value === value)?.label ?? value;
		this.selectedLabel = label.replace(/\n/g, " ");
		this.restoreSelection();
	}

	private restoreSelection(): void {
		this.setValue(this.selectedLabel);
		this.editing = false;
	}

	destroy(): void {
		this.close();
		this.dropdownEl.remove();
	}
}
