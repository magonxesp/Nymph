---
name: booru
description: Find anime character images, wallpapers or visual references for appearance questions outside Rule34.
---

Clarify ambiguous characters or series first. Respect the requested board. Otherwise start with safebooru for general images or konachan.net for wallpapers. Never fall back to Rule34. Use its own skill only on explicit request.

Always include the non-explicit rating filter in tag:
- rating:safe for safebooru, konachan.net, konachan and yandere.
- rating:general for gelbooru and danbooru, where g means general and s means sensitive. Moebooru uses s for safe. Check Safebooru ratings visually too.

Use lowercase underscore tags with character or series qualifiers. Call booru_autocomplete_tags once per board and choose a matching value. On failure try a plausible tag directly. Start booru_posts at page 0 with limit 3, or use booru_random_post for random choices. Compare dimensions, orientation and composition for wallpapers. Relax highres or wallpaper tags before giving up.

Allow three post calls total including errors, page changes and board switches. Stop on success. On failure switch boards only if unspecified, rechecking tags. Report service errors separately from lack of suitable results. Never claim an exhaustive search.

Inspect visuals alongside tags and ratings for identity, clothing and suitability. Never assume a board is safe. Exclude questionable, explicit and unknown ratings by default. Don't describe unseen images. Describe only observed non-explicit features when asked about appearance. Distinguish variants and fan art from canon. Send files only when requested, using post.file_url in media. Never pass off a preview as the original.

Prefer suitable non-explicit results without offering adult alternatives. Only if none qualify and permitted adult material actually appeared, ask for consent before sharing it. Wait without links, previews or media. Never seek, offer or share pornography, graphic sexual material or sexualized minors or childlike characters, regardless of consent. Offer a non-explicit alternative instead.
