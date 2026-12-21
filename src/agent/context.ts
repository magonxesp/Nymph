import path from "node:path"
import { chatModel, chatModelEffort, promptsDir } from "../env.js"
import { log } from "../logging.js"
import { loadSkills } from "./skill.js"
import { readFileSync } from "node:fs"

export const behaviorSystemPrompt = [
	readFileSync(path.join(promptsDir, "behavior.md"), "utf8"),
	`Your current chat model is ${chatModel} with reasoning effort ${chatModelEffort}.`
].join("\n\n")

const availableSkills = await loadSkills()
const skillList = availableSkills.map(
	({ name, description, delegated }) => `- ${name}${delegated ? " [delegated]" : ""} — ${description}`
)

export const skillIndex =
	skillList.length > 0 ? ["Available skills", ...skillList].join("\n") : "No additional skills available."

log.info({ skills: availableSkills.map((skill) => skill.name) }, "Skills loaded")
