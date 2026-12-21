import { browserLimits } from "./limits.js"
import { createConnection } from "@playwright/mcp"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import type { Server } from "@modelcontextprotocol/sdk/server/index.js" with { "resolution-mode": "require" }
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js"
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js"
import { chromium } from "playwright"
import type { Browser, BrowserContext } from "playwright"
import { mkdtemp, open, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import { DdgsClient } from "../ddgs/client.js"
import { log } from "../logging.js"

export interface BrowserSource {
	title: string
	url: string
}

const allowedTools = new Set([
	"browser_navigate",
	"browser_navigate_back",
	"browser_snapshot",
	"browser_click",
	"browser_type",
	"browser_press_key",
	"browser_wait_for"
])

export class BrowserSession {
	public readonly id = randomUUID()
	private readonly log = log.child({ browserSessionId: this.id })
	private readonly searchClient: DdgsClient
	private readonly client = new Client({ name: "nymph-browser", version: "1.0.0" })
	private server?: Server
	private browser?: Browser
	private context?: BrowserContext
	private browserContext?: Promise<BrowserContext>
	private connection?: Promise<void>
	private closing?: Promise<void>
	private outputDir?: string
	private actions = 0
	private searches = 0
	private remainingSnapshot = ""
	private readonly deadline = Date.now() + browserLimits.durationMs
	public readonly sources = new Map<string, BrowserSource>()

	public constructor(private readonly signal?: AbortSignal) {
		this.searchClient = new DdgsClient(undefined, signal)
	}

	public async getTools(): Promise<Tool[]> {
		this.ensureAvailable()
		this.connection ??= this.connect()
		await this.connection
		this.ensureAvailable()

		const { tools } = await this.client.listTools({}, { signal: this.signal, timeout: 10_000 })
		const availableTools = tools.filter((definition) => allowedTools.has(definition.name))
		this.log.info({ tools: availableTools.map((definition) => definition.name) }, "Browser MCP tools loaded")
		return availableTools
	}

	public async search(query: string): Promise<string> {
		this.ensureAvailable()
		const limit = this.actionLimit()
		if (limit || this.searches >= browserLimits.searches) {
			return JSON.stringify({
				status: "limit",
				message: limit ?? "Search limit reached. Use existing results.",
				results: []
			})
		}

		if (this.sources.size >= browserLimits.sources) {
			return JSON.stringify({ status: "limit", message: "Source limit reached. Finish now.", results: [] })
		}

		this.actions += 1
		this.searches += 1
		const startedAt = Date.now()
		try {
			const results = await this.searchClient.search(query)
			while (JSON.stringify({ status: "ok", results }).length > 6000) {
				results.pop()
			}
			this.log.info(
				{
					tool: "ddgs_search_text",
					action: this.actions,
					searches: this.searches,
					durationMs: Date.now() - startedAt
				},
				"Browser search completed"
			)
			return JSON.stringify({ status: "ok", results })
		} catch (error) {
			this.log.warn(
				{ err: error, tool: "ddgs_search_text", durationMs: Date.now() - startedAt },
				"Browser search failed"
			)
			return JSON.stringify({
				status: "unavailable",
				message: "DDGS unavailable. Check NYMPH_DDGS_BASE_URL. Return unavailable without retrying.",
				results: []
			})
		}
	}

	public async callTool(name: string, args: Record<string, unknown>): Promise<string> {
		this.ensureAvailable()
		if (name === "ddgs_search_text") {
			const { query } = z.object({ query: z.string().trim().min(1).max(300) }).parse(args)
			return this.search(query)
		}

		if (name !== "browser_read_more" && !allowedTools.has(name)) {
			this.log.warn({ tool: name }, "Browser MCP tool rejected")
			throw new Error("Browser tool unavailable")
		}

		const limit = this.actionLimit()
		if (limit) {
			return limit
		}

		if (this.sources.size >= browserLimits.sources && name !== "browser_read_more") {
			return "Source limit reached. Finish with available sources."
		}

		this.actions += 1
		if (name === "browser_read_more") {
			return this.nextChunk(this.remainingSnapshot || "No more snapshot content.")
		}

		this.remainingSnapshot = ""
		const startedAt = Date.now()
		const actionLog = this.log.child({ tool: name, action: this.actions })
		actionLog.info(
			{ requestedUrl: args.url, target: args.target, inputKeys: Object.keys(args) },
			"Browser MCP tool started"
		)
		try {
			// The SDK validates this schema, but its return type also includes compatibility results.
			const result = (await this.client.callTool({ name, arguments: args }, CallToolResultSchema, {
				signal: this.signal,
				timeout: Math.max(1, Math.min(15_000, this.deadline - Date.now()))
			})) as CallToolResult
			const text = result.content.flatMap((content) => (content.type === "text" ? [content.text] : [])).join("\n")
			const fullOutput = await this.inlineSnapshot(text)
			const output = fullOutput.slice(0, browserLimits.snapshotChars)

			const snapshotReceived = output.includes("### Snapshot\n```yaml\n")
			const url = /^- Page URL: (https?:\/\/\S+)$/m.exec(output)?.[1]
			const httpStatus = Number(/^- HTTP status: (\d{3})\b/m.exec(output)?.[1] ?? 200)
			const navigationFailed = Boolean(result.isError) || httpStatus >= 400
			const hostname = url ? new URL(url).hostname : ""
			const isSearchPage = hostname === "duckduckgo.com" || hostname.endsWith(".duckduckgo.com")
			let source: BrowserSource | undefined
			if (!navigationFailed && snapshotReceived && !isSearchPage) {
				const page = this.context?.pages().find((candidate) => candidate.url() === url)
				if (page && url) {
					source = { title: (await page.title()).slice(0, 200), url }
					this.sources.set(url, source)
				}
			}
			const details = {
				durationMs: Date.now() - startedAt,
				pageUrl: url,
				pageTitle: source?.title,
				snapshotReceived,
				httpStatus,
				isSearchPage,
				responseChars: output.length,
				sourceRecorded: Boolean(source),
				visitedSources: this.sources.size
			}
			if (navigationFailed) {
				actionLog.warn({ ...details, mcpError: output }, "Browser MCP tool returned an error")
			} else {
				actionLog.info(details, "Browser MCP tool completed")
			}

			if (navigationFailed) {
				const instruction = isSearchPage
					? "DuckDuckGo blocked. Return unavailable."
					: "Page inaccessible. Do not cite it."
				return `Error navigating via MCP:\n${instruction}\n${output}`.slice(0, browserLimits.snapshotChars)
			}

			if (isSearchPage) {
				const instruction = "Search page. Do not cite it. Return to verified sources or DDGS."
				return `${instruction}\n\n${output}`.slice(0, browserLimits.snapshotChars)
			}

			return source ? this.nextChunk(fullOutput) : output
		} catch (error) {
			actionLog.warn({ err: error, durationMs: Date.now() - startedAt }, "Browser MCP tool failed")
			throw error
		}
	}

	private actionLimit(): string | undefined {
		if (this.actions >= browserLimits.actions) {
			return "Action limit reached. Finish with available sources."
		}

		if (this.deadline - Date.now() <= browserLimits.modelTimeoutMs) {
			return "Time reserved for the final answer. Finish with available sources."
		}

		return undefined
	}

	private nextChunk(text: string): string {
		if (text.length <= browserLimits.snapshotChars) {
			this.remainingSnapshot = ""
			return text
		}

		const more = "\n[More content available via browser_read_more]"
		let end = browserLimits.snapshotChars - more.length
		if (/^[\uD800-\uDBFF]$/.test(text.charAt(end - 1))) {
			end -= 1
		}

		this.remainingSnapshot = text.slice(end)
		return text.slice(0, end) + more
	}

	private async connect(): Promise<void> {
		this.outputDir = await mkdtemp(path.join(tmpdir(), "nymph-browser-"))
		const server = await createConnection(
			{
				// The supplied context is already isolated; MCP must reuse it.
				browser: { browserName: "chromium", isolated: false },
				imageResponses: "omit",
				webmcp: false,
				snapshot: { mode: "full" },
				codegen: "none",
				outputDir: this.outputDir,
				filePaths: "absolute",
				timeouts: { action: 5000, navigation: 10_000 }
			},
			() => this.getBrowserContext()
		)
		this.server = server
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
		await server.connect(serverTransport)
		await this.client.connect(clientTransport)
		this.log.info("Browser MCP connected")
	}

	private async inlineSnapshot(text: string): Promise<string> {
		const snapshotLink = /^- \[Snapshot\]\(([^\n]+)\)$/m.exec(text)
		if (!snapshotLink || !this.outputDir) {
			return text
		}

		const filename = path.resolve(snapshotLink[1])
		if (path.dirname(filename) !== this.outputDir) {
			throw new Error("MCP snapshot outside browser session")
		}

		const file = await open(filename, "r")
		try {
			// Bound file reads to what the session could consume, allowing for UTF-8.
			const buffer = Buffer.alloc(browserLimits.snapshotChars * browserLimits.actions * 4)
			const { bytesRead } = await file.read(buffer, 0, buffer.length, 0)
			const snapshot = buffer.subarray(0, bytesRead).toString("utf8")
			return text.replace(snapshotLink[0], () => `\`\`\`yaml\n${snapshot}\n\`\`\``)
		} finally {
			await file.close()
		}
	}

	private getBrowserContext(): Promise<BrowserContext> {
		this.ensureAvailable()
		this.browserContext ??= this.launchBrowser()
		return this.browserContext
	}

	private async launchBrowser(): Promise<BrowserContext> {
		const startedAt = Date.now()
		this.log.info("Browser Chromium starting")
		this.browser = await chromium.launch({ headless: true, timeout: 10_000 })
		this.context = await this.browser.newContext({
			acceptDownloads: false,
			serviceWorkers: "block",
			userAgent:
				"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36"
		})
		this.log.info({ durationMs: Date.now() - startedAt }, "Browser Chromium started")
		return this.context
	}

	private ensureAvailable(): void {
		if (this.closing || this.signal?.aborted || Date.now() >= this.deadline) {
			this.log.warn(
				{
					closed: Boolean(this.closing),
					aborted: Boolean(this.signal?.aborted),
					deadlineExceeded: Date.now() >= this.deadline
				},
				"Browser session unavailable"
			)
			throw new Error("Browser session closed or timed out. Finish now.")
		}
	}

	public close(): Promise<void> {
		this.closing ??= this.dispose()
		return this.closing
	}

	private async dispose(): Promise<void> {
		this.log.debug({ actions: this.actions, visitedSources: this.sources.size }, "Browser session closing")
		await this.connection?.catch(() => {})
		try {
			await this.client.close()
		} finally {
			try {
				await this.server?.close()
			} finally {
				await this.browserContext?.catch(() => {})
				try {
					await this.browser?.close()
				} finally {
					if (this.outputDir) {
						await rm(this.outputDir, { recursive: true, force: true })
					}
					this.log.info(
						{ actions: this.actions, visitedSources: this.sources.size },
						"Browser session closed"
					)
				}
			}
		}
	}
}
