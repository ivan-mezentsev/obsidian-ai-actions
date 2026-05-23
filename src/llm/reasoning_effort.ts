export type ReasoningEffort =
	| "default"
	| "none"
	| "low"
	| "medium"
	| "high"
	| "max";

export const DEFAULT_REASONING_EFFORT: ReasoningEffort = "default";

export const REASONING_EFFORT_OPTIONS: Record<ReasoningEffort, string> = {
	default: "default",
	none: "none",
	low: "low",
	medium: "medium",
	high: "high",
	max: "max",
};

export function isReasoningEffort(value: unknown): value is ReasoningEffort {
	return (
		value === "default" ||
		value === "none" ||
		value === "low" ||
		value === "medium" ||
		value === "high" ||
		value === "max"
	);
}

export function getReasoningEffortDictionary(): Record<string, string> {
	return REASONING_EFFORT_OPTIONS;
}

export type OpenAIResponsesReasoningEffort =
	| "minimal"
	| "low"
	| "medium"
	| "high"
	| "xhigh";

export type OpenAICompletionsReasoningEffort = "low" | "medium" | "high";

export type GeminiThinkingLevel = "minimal" | "low" | "medium" | "high";

export function getOpenAIResponsesReasoningEffort(
	reasoningEffort?: ReasoningEffort
): OpenAIResponsesReasoningEffort | undefined {
	switch (reasoningEffort) {
		case "none":
			return "minimal";
		case "low":
		case "medium":
		case "high":
			return reasoningEffort;
		case "max":
			return "xhigh";
		case "default":
		case undefined:
			return undefined;
		default:
			return assertNever(reasoningEffort);
	}
}

export function getOpenAICompletionsReasoningEffort(
	reasoningEffort?: ReasoningEffort
): OpenAICompletionsReasoningEffort | undefined {
	switch (reasoningEffort) {
		case "none":
		case "low":
			return "low";
		case "medium":
			return "medium";
		case "high":
		case "max":
			return "high";
		case "default":
		case undefined:
			return undefined;
		default:
			return assertNever(reasoningEffort);
	}
}

export function getOpenAICompatibleReasoningEffort(
	reasoningEffort?: ReasoningEffort
): "none" | "low" | "medium" | "high" | undefined {
	switch (reasoningEffort) {
		case "none":
		case "low":
		case "medium":
		case "high":
			return reasoningEffort;
		case "max":
			return "high";
		case "default":
		case undefined:
			return undefined;
		default:
			return assertNever(reasoningEffort);
	}
}

export function getOllamaThinkParam(
	reasoningEffort?: ReasoningEffort
): false | "low" | "medium" | "high" | undefined {
	switch (reasoningEffort) {
		case "none":
			return false;
		case "low":
		case "medium":
		case "high":
			return reasoningEffort;
		case "max":
			return "high";
		case "default":
		case undefined:
			return undefined;
		default:
			return assertNever(reasoningEffort);
	}
}

export function assertReasoningEffortSupported(
	providerName: string,
	reasoningEffort?: ReasoningEffort
): void {
	if (reasoningEffort && reasoningEffort !== "default") {
		throw new Error(
			`${providerName} does not support reasoning effort: ${reasoningEffort}`
		);
	}
}

export function getGeminiThinkingLevel(
	reasoningEffort?: ReasoningEffort
): GeminiThinkingLevel | undefined {
	switch (reasoningEffort) {
		case "none":
			return "minimal";
		case "low":
		case "medium":
		case "high":
			return reasoningEffort;
		case "max":
			return "high";
		case "default":
		case undefined:
			return undefined;
		default:
			return assertNever(reasoningEffort);
	}
}

export function getAnthropicThinkingConfig(
	reasoningEffort?: ReasoningEffort
):
	| { type: "disabled" }
	| { type: "enabled"; budget_tokens: number }
	| undefined {
	switch (reasoningEffort) {
		case "none":
			return { type: "disabled" };
		case "low":
			return { type: "enabled", budget_tokens: 1024 };
		case "medium":
			return { type: "enabled", budget_tokens: 8192 };
		case "high":
			return { type: "enabled", budget_tokens: 24576 };
		case "max":
			return { type: "enabled", budget_tokens: 63999 };
		case "default":
		case undefined:
			return undefined;
		default:
			return assertNever(reasoningEffort);
	}
}

function assertNever(value: never): never {
	throw new Error(`Unsupported reasoning effort: ${String(value)}`);
}
