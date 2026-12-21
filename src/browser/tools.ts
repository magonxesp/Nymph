import { z } from "zod"
import { DynamicStructuredTool } from "@langchain/core/tools"
import type { BrowserSession } from "./session.js"

export async function createBrowserTools(session: BrowserSession): Promise<DynamicStructuredTool[]> {
	const definitions = await session.getTools()

	const search = new DynamicStructuredTool({
		name: "ddgs_search_text",
		description: "Search DDGS for up to five titles, URLs and snippets.",
		schema: z.object({ query: z.string().trim().min(1).max(300) }),
		func: async ({ query }: { query: string }) => session.search(query)
	})

	const readMore = new DynamicStructuredTool({
		name: "browser_read_more",
		description: "Read the next part of the last snapshot without reloading the page.",
		schema: z.object({}),
		func: async () => session.callTool("browser_read_more", {})
	})

	return [
		search,
		readMore,
		...definitions.map(
			(definition) =>
				new DynamicStructuredTool({
					func: async (args: Record<string, unknown>) => session.callTool(definition.name, args),
					name: definition.name,
					description: definition.description ?? definition.name,
					schema: definition.inputSchema
				})
		)
	]
}
