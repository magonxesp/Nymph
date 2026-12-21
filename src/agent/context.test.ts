import { describe, expect, it, vi } from "vitest"
import { behaviorSystemPrompt, skillIndex } from "./context.js"
import { getSkill, readTextFile } from "./tools.js"
import path from "node:path"
import { chatModel, chatModelEffort, skillsDir } from "../env.js"

vi.mock("../task/delegate.js", () => ({ runDelegatedTask: vi.fn() }))

describe("Skill context", () => {
	it("identifies the configured chat model and effort in the shared prompt", () => {
		expect(behaviorSystemPrompt).toContain(
			`current chat model is ${chatModel} with reasoning effort ${chatModelEffort}`
		)
	})

	it("delegates model preferences and loads the Artificial Analysis research instructions", async () => {
		expect(skillIndex).toContain("model-preference [delegated]")

		const skill = await getSkill.invoke({ name: "model-preference" })

		expect(skill).toMatchObject({
			instructions: expect.stringContaining("https://artificialanalysis.ai/leaderboards/models")
		})
	})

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
