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
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { tool } from "langchain"
import { z } from "zod"
import { log } from "../logging.js"
import { createMemoryHistory } from "./history.js"
import { ChatId } from "../chat/id.js"
import { getChatHistorySnapshot } from "../chat/snapshot.js"
import { getConfiguredChat } from "../chat/configuration.js"
import { MemoryContent } from "./content.js"
import { embedMemoryTexts } from "./embedding.js"
import { MemoryId } from "./id.js"
import type { Memory } from "./memory.js"
import { MemoryRepository } from "./repository.js"
import { generateMemories } from "./memory.js"

const repository = new MemoryRepository()

function memoryResult(memory: Memory) {
	return { id: memory.id.value, content: memory.content.value }
}

function memoryError(error: unknown, toolName: string) {
	log.warn({ err: error, tool: toolName }, "Memory tool failed")
	return {
		error: "Memory operation failed."
	}
}

export const createMemory = tool(
	async ({ focus }, runtime) => {
		try {
			const chat = getConfiguredChat(runtime)
			const snapshot = getChatHistorySnapshot(chat)
			const generated = await generateMemories(createMemoryHistory(snapshot), focus, {
				callbacks: runtime.callbacks,
				signal: runtime.signal
			})

			if (generated.length === 0) {
				return { memories: [] }
			}

			const memories = await repository.insertMany(snapshot.chatId, generated)

			return { memories: memories.map(memoryResult) }
		} catch (error) {
			return memoryError(error, "create_memory")
		}
	},
	{
		name: "create_memory",
		description: "Extract and save lasting facts from actual chat history.",
		schema: z
			.object({
				focus: z.string().min(1).nullable().describe("Topic to extract, or null for the full batch")
			})
			.strict()
	}
)

export const queryMemories = tool(
	async ({ query, limit }, runtime) => {
		try {
			const chat = getConfiguredChat(runtime)
			const [embedding] = await embedMemoryTexts([query])
			const results = await repository.search(new ChatId(chat.id, chat.platform), embedding, limit)

			return {
				memories: results.map(({ memory, distance }) => ({
					...memoryResult(memory),
					distance
				}))
			}
		} catch (error) {
			return memoryError(error, "query_memories")
		}
	},
	{
		name: "query_memories",
		description: "Search this chat’s memories by meaning. Returns IDs, text and cosine distances.",
		schema: z
			.object({
				query: z.string().min(1).describe("Natural language query"),
				limit: z.number().int().min(1).max(20).default(5).describe("Maximum results")
			})
			.strict()
	}
)

export const editMemory = tool(
	async ({ id, content }, runtime) => {
		try {
			const chat = getConfiguredChat(runtime)
			const memoryId = new MemoryId(id)
			const memoryContent = new MemoryContent(content)
			const [embedding] = await embedMemoryTexts([memoryContent.value])
			const memory = await repository.update(new ChatId(chat.id, chat.platform), memoryId, {
				content: memoryContent,
				embedding
			})

			if (!memory) {
				return {
					error: "Memory not found in this chat."
				}
			}

			return { memory: memoryResult(memory) }
		} catch (error) {
			return memoryError(error, "edit_memory")
		}
	},
	{
		name: "edit_memory",
		description: "Replace a current chat memory after a confirmed correction.",
		schema: z
			.object({
				id: z
					.string()
					.regex(/^[1-9][0-9]*$/)
					.describe("Memory ID from query_memories or create_memory"),
				content: z.string().min(1).describe("Complete updated memory")
			})
			.strict()
	}
)

export const memoryTools = [createMemory, queryMemories, editMemory]
