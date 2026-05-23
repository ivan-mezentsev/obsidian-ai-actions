import { BaseProviderLLM } from "./base_provider_llm";
import type { AIProvider } from "../types";
import {
	assertReasoningEffortSupported,
	type ReasoningEffort,
} from "./reasoning_effort";

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function isUnknownArray(value: unknown): value is unknown[] {
	return Array.isArray(value);
}

function extractReasoningDetails(value: unknown): string[] {
	if (!isUnknownArray(value)) return [];

	return value.flatMap(item => {
		if (!isRecord(item)) return [];

		const text = item["text"];
		if (typeof text === "string") return [text];

		const content = item["content"];
		if (typeof content === "string") return [content];

		return [];
	});
}

function getFirstDeltaParts(data: unknown): {
	content: string;
	reasoning: string;
} {
	if (!isRecord(data)) return { content: "", reasoning: "" };
	const choices = (data as { choices?: unknown }).choices;
	if (!isUnknownArray(choices) || choices.length === 0) {
		return { content: "", reasoning: "" };
	}
	const firstChoice = choices[0];
	if (!isRecord(firstChoice)) return { content: "", reasoning: "" };
	const delta = (firstChoice as { delta?: unknown }).delta;
	if (!isRecord(delta)) return { content: "", reasoning: "" };
	const content = (delta as { content?: unknown }).content;

	return {
		content: typeof content === "string" ? content : "",
		reasoning: [
			typeof delta["reasoning"] === "string" ? delta["reasoning"] : "",
			typeof delta["reasoning_content"] === "string"
				? delta["reasoning_content"]
				: "",
			...extractReasoningDetails(delta["reasoning_details"]),
		].join(""),
	};
}

function getFirstMessageContent(data: unknown): string | undefined {
	if (!isRecord(data)) return;
	const choices = (data as { choices?: unknown }).choices;
	if (!isUnknownArray(choices) || choices.length === 0) return;
	const firstChoice = choices[0];
	if (!isRecord(firstChoice)) return;
	const message = (firstChoice as { message?: unknown }).message;
	if (!isRecord(message)) return;
	const content = (message as { content?: unknown }).content;
	if (typeof content !== "string") return;
	return content;
}

export class LMStudioLLM extends BaseProviderLLM {
	constructor(
		provider: AIProvider,
		modelName: string,
		useNativeFetch: boolean = false,
		temperatureSupported: boolean = true
	) {
		super(provider, modelName, useNativeFetch, temperatureSupported);
	}

	protected getDefaultBaseUrl(): string {
		return "http://localhost:1234/v1";
	}

	protected getHeaders(): Record<string, string> {
		// LMStudio typically doesn't require authorization for local instances
		// but we'll include the API key if provided
		const headers: Record<string, string> = {
			"Content-Type": "application/json",
		};

		if (this.provider.apiKey) {
			headers["Authorization"] = `Bearer ${this.provider.apiKey}`;
		}

		return headers;
	}

	async autocomplete(
		prompt: string,
		content: string,
		callback?: (text: string) => void,
		temperature?: number,
		userPrompt?: string,
		streaming: boolean = false,
		systemPromptSupport?: boolean,
		reasoningEffort?: ReasoningEffort
	): Promise<string | void> {
		assertReasoningEffortSupported("LM Studio", reasoningEffort);

		// Determine the role for the prompt based on systemPromptSupport
		const promptRole = systemPromptSupport !== false ? "system" : "user";

		const messages = userPrompt
			? [
					{
						role: promptRole,
						content: prompt,
					},
					{
						role: "user",
						content: userPrompt,
					},
					{
						role: "user",
						content: content,
					},
				]
			: [
					{
						role: promptRole,
						content: prompt,
					},
					{
						role: "user",
						content: content,
					},
				];

		const body = {
			model: this.modelName,
			messages: messages,
			...this.getTemperatureParam(temperature),
			stream: streaming,
		};

		const response = await this.makeRequest("/chat/completions", body);

		if (!response.ok) {
			throw new Error(
				`LMStudio API error: ${response.status} ${response.statusText}`
			);
		}

		if (streaming && callback) {
			// Streaming mode
			const reader = response.body?.getReader();
			if (!reader) {
				throw new Error("No response body reader available");
			}

			const decoder = new TextDecoder();
			let buffer = "";
			let isThinking = false;

			const emitReasoning = (text: string) => {
				if (!text) {
					return;
				}

				if (!isThinking) {
					callback(`<think>${text}`);
					isThinking = true;
					return;
				}

				callback(text);
			};

			const emitContent = (text: string) => {
				if (!text) {
					return;
				}

				if (isThinking) {
					callback(`</think>${text}`);
					isThinking = false;
					return;
				}

				callback(text);
			};

			try {
				while (true) {
					const { done, value } = await reader.read();
					if (done) break;

					buffer += decoder.decode(value, { stream: true });
					const lines = buffer.split("\n");
					buffer = lines.pop() || "";

					for (const line of lines) {
						if (line.trim() && line.startsWith("data: ")) {
							const jsonStr = line.slice(6);
							if (jsonStr.trim() === "[DONE]") break;

							try {
								const data: unknown = JSON.parse(jsonStr);
								const delta = getFirstDeltaParts(data);
								emitReasoning(delta.reasoning);
								emitContent(delta.content);
							} catch {
								// Skip invalid JSON lines
							}
						}
					}
				}

				if (isThinking) {
					callback("</think>");
				}
			} finally {
				reader.releaseLock();
			}
			return;
		} else {
			// Non-streaming mode
			const data: unknown = await response.json();

			let result = "";
			const messageContent = getFirstMessageContent(data);
			result = messageContent ?? "";

			// Call callback with the full result if provided
			if (callback && result) {
				callback(result);
			}

			return result;
		}
	}
}
