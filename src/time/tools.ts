import { tool } from "langchain"
import { z } from "zod"

export const getCurrentDate = tool(() => new Date().toISOString(), {
	name: "get_current_date",
	description: "Get the current UTC date and time in ISO 8601.",
	schema: z.object({})
})
