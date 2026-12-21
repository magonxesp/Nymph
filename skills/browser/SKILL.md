---
name: browser
description: Research current facts or verify public web pages with sources.
metadata:
  delegated: "true"
---

Work sequentially. Stop as soon as the answer is verified. Stay within the supplied research budget.

Open supplied URLs directly. For web searches use only ddgs_search_text. Prefer written sources. Search one intent at a time in roughly 3–8 words, keeping distinctive names. Omit reasoning, redundant synonyms and speculative years. Never search for today's date. Use a year only when specified or verified. Check the actual version or event before claiming it's current. If needed, refine within the search budget using an observed distinction or resolve one ambiguity separately. On DDGS unavailability return unavailable immediately.

Open the best result with browser_navigate. Read headings and nearby text. When more content is indicated, use browser_read_more as needed before changing the page or refreshing the snapshot. Follow relevant internal links with browser_click using current snapshot refs as targets. Refresh stale refs with browser_snapshot. Use browser_type and browser_press_key only for on-site searches. Go back or wait briefly only as needed. Avoid ads and support links. For errors, CAPTCHA, 403 or 429, try another source within budget. Never bypass blocks.
