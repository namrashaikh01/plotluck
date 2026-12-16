// Obi's AI brain: forwards the page's prompt to Claude through Netlify AI Gateway.
// Netlify injects ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL automatically on credit-based plans,
// after the site's first production deploy. You can also set your own ANTHROPIC_API_KEY instead.
// Optional env var OBI_MODEL picks the model (default below).

const DEFAULT_MODEL = "claude-haiku-5-5";
const MAX_PROMPT_CHARS = 24000;

export default async (req) => {
  const key = Netlify.env.get("ANTHROPIC_API_KEY");
  const base = (Netlify.env.get("ANTHROPIC_BASE_URL") || "https://api.anthropic.com").replace(/\/+$/, "");

  // Health check used by the page to decide between Claude and the built-in shelf.
  if (req.method === "GET") return Response.json({ ok: Boolean(key), model: Netlify.env.get("OBI_MODEL") || DEFAULT_MODEL });
  if (req.method !== "POST") return Response.json({ error: "method_not_allowed" }, { status: 405 });
  if (!key) return Response.json({ error: "not_configured" }, { status: 503 });

  let prompt = "";
  try {
    const body = await req.json();
    prompt = typeof body.prompt === "string" ? body.prompt : "";
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${base}/v1/messages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: Netlify.env.get("OBI_MODEL") || DEFAULT_MODEL,
        max_tokens: 6000,
        thinking: { type: "disabled" },
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error("Claude call failed", upstream.status, detail.slice(0, 500));
      const limited = upstream.status === 429;
      return Response.json({ error: limited ? "rate_limited" : "upstream_error" }, { status: limited ? 429 : 502 });
    }

    const data = await upstream.json();
    const blocks = Array.isArray(data.content) ? data.content : [];
    const text = blocks.filter((c) => c && c.type === "text").map((c) => c.text || "").join("").trim();
    if (!text) {
      const why = `${data.stop_reason || "no_stop_reason"}; blocks: ${blocks.map((c) => c && c.type).join(",") || "none"}`;
      console.error("Claude returned no text", why, JSON.stringify(data).slice(0, 500));
      return Response.json({ error: `empty_reply (${why})` }, { status: 502 });
    }
    return Response.json({ text, truncated: data.stop_reason === "max_tokens", model: data.model });
  } catch (err) {
    console.error("Claude call error", err);
    return Response.json({ error: "upstream_error" }, { status: 502 });
  }
};

export const config = {
  path: "/api/obi",
  // Keeps one visitor from burning through your credits: 12 requests a minute per IP.
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
