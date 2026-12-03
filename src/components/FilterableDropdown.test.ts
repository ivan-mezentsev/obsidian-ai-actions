import { App } from "obsidian";
import { FilterableDropdown } from "./FilterableDropdown";

class TestDropdown extends FilterableDropdown {
	visibleOptions() {
		return this.getSuggestions(this.getValue());
	}
}

const options = [
	{ value: "id-a", label: "Alpha\n(Provider A)" },
	{ value: "id-b", label: "Beta\n(Provider B)" },
];

function setup(selected = "id-a") {
	const container = document.createElement("div");
	const save = jest.fn<void, [string]>();
	const dropdown = new TestDropdown(
		new App(),
		container,
		options,
		selected,
		save
	);
	const input = container.querySelector("input");
	if (!input) throw new Error("Missing model input");
	function type(value: string) {
		if (!input) throw new Error("Missing model input");
		input.value = value;
		input.dispatchEvent(new Event("input"));
	}
	return { container, dropdown, input, save, type };
}

describe("model suggestions", () => {
	it("offers all models before typing, even when a model is already selected", () => {
		const { dropdown } = setup();
		expect(dropdown.getValue()).toBe("Alpha (Provider A)");
		expect(dropdown.visibleOptions()).toEqual(options);
	});

	it("filters by provider or name without committing the search text", () => {
		const { dropdown, input, type, save } = setup();
		type("pRoViDeR B");
		expect(dropdown.visibleOptions()).toEqual([options[1]]);
		type("ALPH");
		expect(dropdown.visibleOptions()).toEqual([options[0]]);
		type("unknown");
		expect(dropdown.visibleOptions()).toEqual([]);
		type("");
		expect(dropdown.visibleOptions()).toEqual(options);
		input.dispatchEvent(new Event("blur"));
		expect(input.value).toBe("Alpha (Provider A)");
		expect(save).not.toHaveBeenCalled();
	});

	it("commits the ID rather than the label and preserves multiline option text", () => {
		const { dropdown, save, container } = setup();
		const row = document.createElement("div");
		dropdown.renderSuggestion(options[1], row);
		expect(row.textContent).toBe(options[1].label);
		dropdown.selectSuggestion(options[1]);
		expect(save).toHaveBeenCalledTimes(1);
		expect(save).toHaveBeenCalledWith("id-b");
		expect(dropdown.getValue()).toBe("Beta (Provider B)");
		expect(dropdown.visibleOptions()).toEqual(options);
		dropdown.destroy();
		expect(container.childElementCount).toBe(0);
	});

	it("keeps a manually configured name when it is absent from the fetched models", () => {
		const { dropdown } = setup("custom-model");
		expect(dropdown.getValue()).toBe("custom-model");
		expect(dropdown.visibleOptions()).toEqual(options);
	});
});
