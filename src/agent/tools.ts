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
import { skills } from "./skill.js"
import z from "zod"
import path from "node:path"
import { skillsDir } from "../env.js"
import fs from "node:fs/promises"
import { editMemory, queryMemories, memoryTools } from "../memory/tools.js"
import { browserResearch } from "./browser.js"
import { booruTools } from "../booru/tools.js"
import { getCurrentDate } from "../time/tools.js"
import { searchStickers } from "../stickers/tools.js"
import { taskTools } from "../task/tools.js"

export const readTextFile = tool(async ({ path }) => await fs.readFile(path, "utf8"), {
	name: "read_text_file",
	description: "Read a text reference from a loaded skill.",
	schema: z.object({ path: z.string().describe("File path") })
})

export const getSkill = tool(
	async ({ name }) => {
		const skill = skills.get(name)

		if (!skill) {
			return "Skill unavailable."
		}

		return { directory: path.join(skillsDir, name), instructions: skill.content.trim() }
	},
	{
		name: "get_skill",
		description: "Load instructions and reference directory for a listed skill.",
		schema: z.object({ name: z.string().describe("Skill name") })
	}
)

const tools = [searchStickers, getSkill, readTextFile, getCurrentDate, ...booruTools, ...memoryTools, ...taskTools]

export const taskAgentTools = [
	getSkill,
	readTextFile,
	getCurrentDate,
	queryMemories,
	editMemory,
	browserResearch,
	...booruTools
]

export default tools
