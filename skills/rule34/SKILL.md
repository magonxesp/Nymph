---
name: rule34
description: Search Rule34 only when the user explicitly names the site.
---

Respect the requested subject and preferences.

Use lowercase snake_case tags with distinguishing qualifiers. Call rule34_autocomplete_tags once and select a matching value. On failure use a plausible tag directly. If unclear, ask for clarification.

For a specific subject use rule34_random_post only when suitability is established. It returns a URL alone, with no visual verification. For free choice, use rule34_posts and select by metadata. Limit both paths combined to three post calls, starting pagination at zero. Stop on a post tool error and report it briefly. Never open or download files. Never claim visual inspection. Skip uncertain results.

Send the original URL (file_url for listed posts) in media with empty text. Determine type from metadata or extension. If nothing qualifies, say so without naming the attempted tag and leave media empty.
