// Cloudflare Pages Function: the "Tell me first" list. Needs a KV namespace bound as SIGNUPS.
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export const onRequestGet = ({ env }) => json({ ready: Boolean(env.SIGNUPS) });

export async function onRequestPost({ request, env }) {
  if (!env.SIGNUPS) return json({ error: "not set up" }, 503);
  if (new URL(request.headers.get("origin") ?? "http://none").host !== new URL(request.url).host) return json({ error: "wrong site" }, 403);
  const { email } = await request.json().catch(() => ({}));
  const e = String(email ?? "").trim().toLowerCase();
  if (e.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return json({ error: "check the email" }, 400);
  await env.SIGNUPS.put(e, new Date().toISOString());
  return json({ ok: true });
}
