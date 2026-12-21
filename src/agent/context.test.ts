import { describe, expect, it, vi } from "vitest"
import { skillIndex } from "./context.js"
import { getSkill, readTextFile } from "./tools.js"
import path from "node:path"
import { skillsDir } from "../env.js"

vi.mock("../task/delegate.js", () => ({ runDelegatedTask: vi.fn() }))

describe("Skill context", () => {
	it("shows delegation without loading the browser manual into chat", () => {
		expect(skillIndex).toContain("browser [delegated]")
		expect(skillIndex).not.toContain("memory [delegated]")
		expect(skillIndex).not.toContain("ddgs_search_text")
		expect(skillIndex).not.toContain(skillsDir)
	})

	it("loads reference instructions and reads the profile as text", async () => {
		const directory = path.join(skillsDir, "nymph-context")
		const skill = await getSkill.invoke({ name: "nymph-context" })

		expect(skill).toEqual({ directory, instructions: expect.stringContaining("read_text_file") })

		const profile = await readTextFile.invoke({ path: path.join(directory, "references", "nymph.md") })
		expect(profile).toEqual(expect.stringContaining("Nymph"))
	})
})
