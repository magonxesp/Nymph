import { findSticker } from "../stickers/catalog.js"
import { getTelegramApi } from "./api.js"

const files = new Map<string, string>()

export async function resolveSticker(id: string) {
	const sticker = findSticker(id)

	if (!sticker) {
		throw new Error("Unknown sticker")
	}

	if (!files.has(id)) {
		const set = await getTelegramApi().getStickerSet(sticker.pack)

		for (const entry of set.stickers) {
			files.set(entry.file_unique_id, entry.file_id)
		}
	}

	const fileId = files.get(id)
	if (!fileId) {
		throw new Error("Sticker removed from Telegram pack")
	}

	return { fileId, description: sticker.description }
}
