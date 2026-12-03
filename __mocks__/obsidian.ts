// Mock for Obsidian API
interface MockApp {
	vault: Vault;
	workspace: {
		getActiveFile: () => TFile | null;
		getLeavesOfType: () => unknown[];
		activeLeaf: unknown;
	};
}

interface MockManifest {
	id: string;
	name: string;
	version: string;
	description?: string;
}

export class Plugin {
	app: MockApp;
	manifest: MockManifest;

	constructor(app: MockApp, manifest: MockManifest) {
		this.app = app;
		this.manifest = manifest;
	}

	onload() {}
	onunload() {}
	addCommand() {}
	addSettingTab() {}
	loadData() {
		return Promise.resolve({});
	}
	saveData() {
		return Promise.resolve();
	}
}

export abstract class AbstractInputSuggest<T> {
	constructor(
		_app: App,
		private readonly input: HTMLInputElement
	) {}

	setValue(value: string) {
		this.input.value = value;
	}
	getValue() {
		return this.input.value;
	}
	close() {}
	protected abstract getSuggestions(query: string): T[] | Promise<T[]>;
}

export class TextComponent {
	readonly inputEl: HTMLInputElement;
	constructor(container: HTMLElement) {
		this.inputEl = container.appendChild(document.createElement("input"));
	}
	setPlaceholder(value: string) {
		this.inputEl.placeholder = value;
		return this;
	}
	setValue(value: string) {
		this.inputEl.value = value;
		return this;
	}
	onChange(callback: (value: string) => void) {
		this.inputEl.addEventListener("input", () =>
			callback(this.inputEl.value)
		);
		return this;
	}
}

export class Setting {
	readonly controlEl: HTMLDivElement;
	constructor(public containerEl: HTMLElement) {
		this.controlEl = containerEl.createDiv();
	}
	setName() {
		return this;
	}
	setDesc() {
		return this;
	}
	clear() {
		this.controlEl.replaceChildren();
		return this;
	}
	addText(callback: (text: TextComponent) => void) {
		callback(new TextComponent(this.controlEl));
		return this;
	}
	addButton() {
		return this;
	}
	addToggle() {
		return this;
	}
	addDropdown() {
		return this;
	}
}

export class PluginSettingTab {
	constructor(
		public app: MockApp,
		public plugin: Plugin
	) {}
	display() {}
}

export class Modal {
	readonly contentEl = document.createElement("div");
	constructor(public app: MockApp) {}
	open() {}
	close() {}
	onOpen() {}
	onClose() {}
}

export class Notice {
	constructor(_message: string, _timeout?: number) {}
}

export const Platform = {
	isMobile: false,
	isDesktop: true,
	isWin: false,
	isMacOS: true,
	isLinux: false,
};

export class Component {
	load() {}
	unload() {}
	addChild() {}
	removeChild() {}
}

export class TFile {
	constructor(public path: string) {}
	name: string = "";
	basename: string = "";
	extension: string = "";
}

export class Vault {
	read() {
		return Promise.resolve("");
	}
	create() {
		return Promise.resolve(new TFile(""));
	}
	modify() {
		return Promise.resolve();
	}
	delete() {
		return Promise.resolve();
	}
}

export class App {
	vault = new Vault();
	workspace = {
		getActiveFile: () => null,
		getLeavesOfType: () => [],
		activeLeaf: null,
	};
}
