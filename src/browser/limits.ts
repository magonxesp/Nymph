export const browserLimits = {
	durationMs: 120_000,
	modelTimeoutMs: 20_000,
	actions: 20,
	searches: 5,
	sources: 8,
	citations: 5,
	snapshotChars: 24_000,
	outputTokens: 1500,
	recursionLimit: 45
} as const

export function browserBudgetPrompt(): string {
	const limits = browserLimits
	return [
		`Finish within ${limits.durationMs / 1000} seconds and ${limits.actions} actions including failures and snapshot continuations.`,
		`Use up to ${limits.searches} DDGS searches and ${limits.sources} verified pages. Cite at most ${limits.citations} URLs.`,
		"After the last search you can still open results. When asked to finish, answer immediately using verified evidence."
	].join(" ")
}
