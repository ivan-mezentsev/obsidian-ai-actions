import { BaseProviderLLM } from "./base_provider_llm";
import type { AIProvider } from "../types";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
	extractGeminiDisplayText,
	GeminiThinkingStreamFormatter,
	type GeminiResponseLike,
} from "../utils/thinking-tags-gemini";
import {
	getGeminiThinkingLevel,
	type GeminiThinkingLevel,
	type ReasoningEffort,
} from "./reasoning_effort";

type GeminiThinkingConfig = {
	includeThoughts?: boolean;
	thinkingLevel?: ThinkingLevel;
};

/**
 * Map our domain-level thinking level (lowercase string) to the SDK's
 * `ThinkingLevel` string-enum. Since `@google/genai` v2.x the SDK uses
 * UPPERCASE enum values (`MINIMAL`/`LOW`/`MEDIUM`/`HIGH`) for
 * `ThinkingConfig.thinkingLevel`, while we keep the domain type as a stable
 * lowercase literal union (see `reasoning_effort.ts`).
 */
function toSdkThinkingLevel(level: GeminiThinkingLevel): ThinkingLevel {
	switch (level) {
		case "minimal":
			return ThinkingLevel.MINIMAL;
		case "low":
			return ThinkingLevel.LOW;
		case "medium":
			return ThinkingLevel.MEDIUM;
		case "high":
			return ThinkingLevel.HIGH;
		default: {
			const exhaustiveCheck: never = level;
			throw new Error(
				`Unsupported Gemini thinking level: ${String(exhaustiveCheck)}`
			);
		}
	}
}

export class GeminiLLM extends BaseProviderLLM {
	private client: GoogleGenAI;

	private supportsThoughtSummaries(): boolean {
		return /gemini-(2\.5|3)/i.test(this.modelName);
	}

	constructor(
		provider: AIProvider,
		modelName: string,
		useNativeFetch: boolean = false,
		temperatureSupported: boolean = true
	) {
		super(provider, modelName, useNativeFetch, temperatureSupported);

		this.client = new GoogleGenAI({
			apiKey: provider.apiKey,
			apiVersion: "v1beta",
		});
	}

	protected getDefaultBaseUrl(): string {
		// Not used with SDK, but kept for compatibility
		return "https://generativelanguage.googleapis.com/v1beta";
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
		try {
			const useSystemPrompt = systemPromptSupport !== false;

			const contents = userPrompt
				? useSystemPrompt
					? [
							{ role: "user", parts: [{ text: userPrompt }] },
							{ role: "user", parts: [{ text: content }] },
						]
					: [
							{ role: "user", parts: [{ text: prompt }] },
							{ role: "user", parts: [{ text: userPrompt }] },
							{ role: "user", parts: [{ text: content }] },
						]
				: useSystemPrompt
					? [{ role: "user", parts: [{ text: content }] }]
					: [
							{ role: "user", parts: [{ text: prompt }] },
							{ role: "user", parts: [{ text: content }] },
						];

			const config: {
				temperature?: number;
				systemInstruction?: string;
				thinkingConfig?: GeminiThinkingConfig;
			} = {
				...this.getTemperatureParam(temperature),
			};
			const thinkingLevel = getGeminiThinkingLevel(reasoningEffort);

			if (this.supportsThoughtSummaries()) {
				config.thinkingConfig = {
					includeThoughts: true,
				};
			}

			if (thinkingLevel) {
				config.thinkingConfig = {
					...config.thinkingConfig,
					thinkingLevel: toSdkThinkingLevel(thinkingLevel),
				};
			}

			// Add system instruction when system prompt support is enabled
			if (useSystemPrompt) {
				config.systemInstruction = userPrompt ? prompt : prompt;
			}

			if (streaming && callback) {
				// Streaming mode
				const streamFormatter = new GeminiThinkingStreamFormatter();
				const stream = await this.client.models.generateContentStream({
					model: this.modelName,
					contents,
					config,
				});

				for await (const chunk of stream) {
					const chunkText = streamFormatter.pushResponse(
						chunk as unknown as GeminiResponseLike
					);
					if (chunkText) {
						callback(chunkText);
					}
				}

				const trailingChunkText = streamFormatter.flush();
				if (trailingChunkText) {
					callback(trailingChunkText);
				}
				return;
			} else {
				// Non-streaming mode
				const response = await this.client.models.generateContent({
					model: this.modelName,
					contents,
					config,
				});

				const result = extractGeminiDisplayText(
					response as unknown as GeminiResponseLike
				);

				// Call callback with the full result if provided
				if (callback && result) {
					callback(result);
				}

				return result;
			}
		} catch (error) {
			throw new Error(
				`Gemini SDK error: ${error instanceof Error ? error.message : "Unknown error"}`
			);
		}
	}
}
