import { readFileSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { rootDir } from "../env.js"

type Sticker = {
	id: string
	category: string
	description: string
	intent: string
}

type StickerPack = {
	name: string
	label: string
	stickers: Sticker[]
}

const text = z.string().trim().min(1)
const packSchema = z.strictObject({
	name: text,
	label: text,
	stickers: z.array(z.strictObject({ id: text, category: text, description: text, intent: text })).min(1)
}) satisfies z.ZodType<StickerPack>

const config: unknown = JSON.parse(readFileSync(join(rootDir, "context/stickers.json"), "utf8"))
const packs = z.array(packSchema).min(1).parse(config)
const stickers = packs.flatMap((pack) =>
	pack.stickers.map((sticker) => ({
		...sticker,
		pack: pack.name,
		description: `${pack.label} — ${sticker.description}`
	}))
)

export const categories = [...new Set(stickers.map((sticker) => sticker.category))]

export function listStickers(category: string) {
	return stickers
		.filter((sticker) => sticker.category === category)
		.map(({ id, description, intent }) => ({ id, description, intent }))
}

export function findSticker(id: string) {
	return stickers.find((sticker) => sticker.id === id)
}
