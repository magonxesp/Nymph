import { tool } from "langchain"
import { z } from "zod"
import { categories, listStickers } from "./catalog.js"

export const searchStickers = tool(({ category }) => listStickers(category), {
	name: "search_stickers",
	description: "List stickers by category. Match the intent to your reply and the visual description to its tone.",
	schema: z.object({ category: z.enum(categories) })
})
