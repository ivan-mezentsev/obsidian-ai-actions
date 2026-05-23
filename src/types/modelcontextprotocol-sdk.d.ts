/**
 * Type-only stub for `@modelcontextprotocol/sdk` — an OPTIONAL peer dependency
 * of `@google/genai` (declared in its `package.json` as
 * `peerDependenciesMeta.@modelcontextprotocol/sdk.optional = true`).
 *
 * `@google/genai`'s public `.d.ts` performs a top-level
 * `import type { Client } from '@modelcontextprotocol/sdk/client/index.js'`,
 * which makes TypeScript fail when the optional peer is not installed, even
 * though we do not use MCP-based tools at runtime (see
 * https://github.com/googleapis/js-genai — `mcpToTool`/`Client` API).
 *
 * This stub provides the minimal surface (`Client` class) that the imported
 * `.d.ts` references so the type-check passes. It is NEVER loaded at runtime
 * because nothing in this project calls into the MCP client surface; the
 * Google GenAI bundle only references it through `import type`.
 *
 * If/when we start using MCP tools, replace this stub by installing the real
 * `@modelcontextprotocol/sdk` package.
 */
declare module "@modelcontextprotocol/sdk/client/index.js" {
	export class Client {}
}
