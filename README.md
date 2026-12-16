# Plot Luck — To Watch or Not to Watch

Movie and series recommendations by mood, chatting with Obi. Claude picks the titles
through Netlify AI Gateway, so no API key is needed.

## Files
- public/index.html — the app
- netlify/functions/obi.mjs — Obi's AI brain at /api/obi (calls Claude, 12 requests/min per visitor)
- netlify.toml, package.json — tell Netlify to run a build, so the function gets deployed

## Settings you can change (Netlify > Project configuration > Environment variables)
- OBI_MODEL — the Claude model. Default claude-haiku-5-5 (cheapest). claude-sonnet-5-5 gives sharper picks but costs about 3x the credits.
- ANTHROPIC_API_KEY — only if you want to pay Anthropic directly instead of using Netlify credits.

Redeploy after changing a variable.
