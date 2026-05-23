import {
	getAnthropicThinkingConfig,
	getGeminiThinkingLevel,
	getOllamaThinkParam,
	getOpenAICompatibleReasoningEffort,
	getOpenAICompletionsReasoningEffort,
	getOpenAIResponsesReasoningEffort,
	getReasoningEffortDictionary,
} from "./reasoning_effort";

describe("reasoning effort", () => {
	it("exposes all editor options", () => {
		expect(Object.keys(getReasoningEffortDictionary())).toEqual([
			"default",
			"none",
			"low",
			"medium",
			"high",
			"max",
		]);
	});

	it("maps OpenAI Responses efforts", () => {
		expect(getOpenAIResponsesReasoningEffort("default")).toBeUndefined();
		expect(getOpenAIResponsesReasoningEffort("none")).toBe("minimal");
		expect(getOpenAIResponsesReasoningEffort("low")).toBe("low");
		expect(getOpenAIResponsesReasoningEffort("medium")).toBe("medium");
		expect(getOpenAIResponsesReasoningEffort("high")).toBe("high");
		expect(getOpenAIResponsesReasoningEffort("max")).toBe("xhigh");
	});

	it("maps OpenAI Chat Completions efforts", () => {
		expect(getOpenAICompletionsReasoningEffort("default")).toBeUndefined();
		expect(getOpenAICompletionsReasoningEffort("none")).toBe("low");
		expect(getOpenAICompletionsReasoningEffort("low")).toBe("low");
		expect(getOpenAICompletionsReasoningEffort("medium")).toBe("medium");
		expect(getOpenAICompletionsReasoningEffort("high")).toBe("high");
		expect(getOpenAICompletionsReasoningEffort("max")).toBe("high");
	});

	it("maps OpenAI-compatible efforts", () => {
		expect(getOpenAICompatibleReasoningEffort("default")).toBeUndefined();
		expect(getOpenAICompatibleReasoningEffort("none")).toBe("none");
		expect(getOpenAICompatibleReasoningEffort("low")).toBe("low");
		expect(getOpenAICompatibleReasoningEffort("medium")).toBe("medium");
		expect(getOpenAICompatibleReasoningEffort("high")).toBe("high");
		expect(getOpenAICompatibleReasoningEffort("max")).toBe("high");
	});

	it("maps Gemini thinking levels", () => {
		expect(getGeminiThinkingLevel("default")).toBeUndefined();
		expect(getGeminiThinkingLevel("none")).toBe("minimal");
		expect(getGeminiThinkingLevel("low")).toBe("low");
		expect(getGeminiThinkingLevel("medium")).toBe("medium");
		expect(getGeminiThinkingLevel("high")).toBe("high");
		expect(getGeminiThinkingLevel("max")).toBe("high");
	});

	it("maps Ollama native think values", () => {
		expect(getOllamaThinkParam("default")).toBeUndefined();
		expect(getOllamaThinkParam("none")).toBe(false);
		expect(getOllamaThinkParam("low")).toBe("low");
		expect(getOllamaThinkParam("medium")).toBe("medium");
		expect(getOllamaThinkParam("high")).toBe("high");
		expect(getOllamaThinkParam("max")).toBe("high");
	});

	it("maps Anthropic thinking configs", () => {
		expect(getAnthropicThinkingConfig("default")).toBeUndefined();
		expect(getAnthropicThinkingConfig("none")).toEqual({
			thinking: { type: "disabled" },
		});
		expect(getAnthropicThinkingConfig("low")).toEqual({
			thinking: { type: "adaptive" },
			output_config: { effort: "low" },
		});
		expect(getAnthropicThinkingConfig("medium")).toEqual({
			thinking: { type: "adaptive" },
			output_config: { effort: "medium" },
		});
		expect(getAnthropicThinkingConfig("high")).toEqual({
			thinking: { type: "adaptive" },
			output_config: { effort: "high" },
		});
		expect(getAnthropicThinkingConfig("max")).toEqual({
			thinking: { type: "adaptive" },
			output_config: { effort: "max" },
		});
	});
});
