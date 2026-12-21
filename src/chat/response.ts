import { z } from "zod"

export type ResponseMedia = {
	url: string
	type: "photo" | "animation" | "video"
}

export type PrivateResponse = {
	text: string
	media: ResponseMedia[]
}

export const responseMediaSchema = z
	.object({
		url: z
			.string()
			.regex(/^https?:\/\/\S+$/)
			.refine((url) => URL.canParse(url), "Invalid media URL")
			.describe("Original HTTP(S) file URL from tool output. Never invent URLs or send base64 or data URLs."),
		type: z
			.enum(["photo", "animation", "video"])
			.describe("photo for stills, animation for GIF or silent MP4, video otherwise")
	})
	.strict() satisfies z.ZodType<ResponseMedia>

export const responseMediaListSchema = z.array(responseMediaSchema).describe("Attachments or an empty list")

export const privateResponseSchema = z
	.object({
		text: z.string().describe("Plain text without Markdown or HTML. Empty only with attachments."),
		media: responseMediaListSchema
	})
	.strict() satisfies z.ZodType<PrivateResponse>
