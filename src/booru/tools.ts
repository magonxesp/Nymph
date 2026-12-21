/**
 * Nymph
 * Copyright (C) 2026  MagonxESP
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { tool } from "langchain"
import { z } from "zod"
import { booruNames, getBooruClient } from "./client.js"
import type { BooruName } from "./client.js"
import type { Post } from "./post.js"
import { downloadImages } from "../media/remote.js"
import { log } from "../logging.js"
import { Rule34Client } from "./gelbooru.js"

const rule34Client = new Rule34Client()

type ImageContent = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }

const booruSchema = z
	.enum(booruNames)
	.exclude(["rule34"])
	.describe("konachan means konachan.com, yandere means yande.re")
const tagSchema = z.string().trim().min(1).describe("Space-separated tags")

async function postImages(booru: BooruName, post: Post): Promise<ImageContent[]> {
	const content: ImageContent[] = [{ type: "text", text: JSON.stringify({ booru, post }) }]
	const url = post.file_url || post.sample_url || post.preview_url

	if (!url) {
		content.push({
			type: "text",
			text: "No accessible image."
		})
		return content
	}

	try {
		const images = await downloadImages(url)

		for (const image of images) {
			content.push({ type: "image_url", image_url: { url: image } })
		}
	} catch (error) {
		log.warn({ err: error, booru, postId: post.id }, "Booru image download failed")
		content.push({
			type: "text",
			text: "Image download failed. Only metadata and URL available."
		})
	}

	return content
}

function booruError(error: unknown, toolName: string) {
	log.warn({ err: error, tool: toolName }, "Booru tool failed")
	return { error: error instanceof Error ? error.message : String(error) }
}

export const booruAutocompleteTags = tool(
	async ({ tag, booru }) => {
		try {
			return await getBooruClient(booru).autocompleteTags(tag)
		} catch (error) {
			return booruError(error, "booru_autocomplete_tags")
		}
	},
	{
		name: "booru_autocomplete_tags",
		description: "Suggest tags for this board.",
		schema: z.object({ tag: tagSchema, booru: booruSchema }).strict()
	}
)

export const booruRandomPost = tool(
	async ({ tag, booru }) => {
		try {
			const post = await getBooruClient(booru).getRandomPost(tag)

			if (!post) {
				return `No posts found on ${booru} for tag ${tag}.`
			}

			return await postImages(booru, post)
		} catch (error) {
			return booruError(error, "booru_random_post")
		}
	},
	{
		name: "booru_random_post",
		description: "Get one random matching post with metadata and visual samples when available.",
		schema: z.object({ tag: tagSchema, booru: booruSchema }).strict()
	}
)

export const booruPosts = tool(
	async ({ tag, booru, page, limit }) => {
		try {
			const posts = await getBooruClient(booru).getPosts(tag, {
				page,
				limit
			})
			const content: ImageContent[] = [
				{
					type: "text",
					text: JSON.stringify({
						booru,
						count: posts.count,
						offset: posts.offset
					})
				}
			]

			for (const post of posts.items) {
				content.push(...(await postImages(booru, post)))
			}

			return content
		} catch (error) {
			return booruError(error, "booru_posts")
		}
	},
	{
		name: "booru_posts",
		description: "Get matching posts with metadata and visual samples when available. Animations appear as frames.",
		schema: z
			.object({
				tag: tagSchema,
				booru: booruSchema,
				page: z.number().int().min(0).default(0).describe("Zero-based page"),
				limit: z.number().int().min(1).max(5).default(3).describe("Maximum images")
			})
			.strict()
	}
)

export const rule34AutocompleteTags = tool(
	async (input) => {
		try {
			return await rule34Client.autocompleteTags(input.tag)
		} catch (error) {
			log.warn({ error, tool: "rule34_autocomplete_tags", input }, "Rule34 autocomplete tags failed")
			return {
				error: error instanceof Error ? error.message : String(error)
			}
		}
	},
	{
		name: "rule34_autocomplete_tags",
		description: "Suggest Rule34 tags.",
		schema: z.object({
			tag: z.string().min(1).describe("Partial tag")
		})
	}
)

export const rule34RandomPost = tool(
	async (input) => {
		try {
			const post = await rule34Client.getRandomPost(input.tag)

			if (!post) {
				return `No posts found for tag ${input.tag}.`
			}

			return post.file_url
		} catch (error) {
			log.warn({ error, tool: "rule34_random_post", input }, "Rule34 random post search failed")
			return {
				error: error instanceof Error ? error.message : String(error)
			}
		}
	},
	{
		name: "rule34_random_post",
		description: "Get only the original file URL of a random matching Rule34 post.",
		schema: z.object({
			tag: z.string().min(1).describe("Rule34 search tag")
		})
	}
)

export const rule34Posts = tool(
	async (input) => {
		try {
			return await rule34Client.getPosts(input.tag, {
				page: input.page,
				limit: input.limit
			})
		} catch (error) {
			log.warn({ error, tool: "rule34_posts", input }, "Rule34 post search failed")
			return {
				error: error instanceof Error ? error.message : String(error)
			}
		}
	},
	{
		name: "rule34_posts",
		description: "List matching Rule34 posts with metadata and file URLs.",
		schema: z.object({
			tag: z.string().min(1).describe("Rule34 search tag"),
			page: z.number().min(0).describe("Zero-based page"),
			limit: z.number().min(1).max(15).describe("Posts per page")
		})
	}
)

export const booruTools = [
	rule34AutocompleteTags,
	rule34RandomPost,
	rule34Posts,
	booruAutocompleteTags,
	booruRandomPost,
	booruPosts
]
