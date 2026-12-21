import { describe, expect, it } from "vitest"
import { categories, findSticker, listStickers } from "./catalog.js"
import { searchStickers } from "./tools.js"

describe("sticker catalog", () => {
	it("has unique IDs and only the reviewed subset of ForgerFamily", () => {
		const stickers = categories.flatMap(listStickers)
		const ids = new Set(stickers.map((sticker) => sticker.id))
		const anya = stickers.filter((sticker) => findSticker(sticker.id)?.pack === "ForgerFamily")

		expect(ids.size).toBe(stickers.length)
		expect(ids.size).toBe(120)
		expect(anya).toHaveLength(28)
		expect(anya.every((sticker) => sticker.description.startsWith("Anya —"))).toBe(true)
	})

	it("offers descriptions and conversational intents for the requested mood", async () => {
		const results = await searchStickers.invoke({ category: "smug" })
		expect(results).toEqual(listStickers("smug"))
		expect(results).toContainEqual({
			id: expect.any(String),
			description: "Anya — Smug smile with a sideways glance",
			intent: "Tease someone who just admitted you were right."
		})
		expect(listStickers("unknown")).toEqual([])
	})
})
