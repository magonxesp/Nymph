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

export type ChatMedia = ResponseMedia | { type: "sticker"; id: string }

const stickerSchema = z.strictObject({
	type: z.literal("sticker"),
	id: z.string().min(1).describe("Exact sticker ID from search_stickers")
})

export const chatMediaListSchema = z.array(z.union([responseMediaSchema, stickerSchema]))

export const privateChatResponseSchema = privateResponseSchema.extend({
	media: chatMediaListSchema
}) satisfies z.ZodType<{ text: string; media: ChatMedia[] }>
