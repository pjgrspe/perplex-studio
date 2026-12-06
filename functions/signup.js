// Cloudflare Pages Function: the "Tell me first" list.
// Needs a KV namespace bound as SIGNUPS. With BREVO_API_KEY and BREVO_LIST_ID set, each new
// signup is also added to the Brevo list and gets the welcome email from studio@.
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const FROM = { name: "PERPLEX Studio", email: "studio@perplextheworld.com" };
const SUBJECT = "You're on the list";
const TEXT = `Thanks for signing up. You'll hear from us when there's something worth your time, and not before.

What's coming:
- 12 January: we launch on Product Hunt. We'll remind you before, and send the link on the day.
- New showcase pieces as we make them.

You don't have to wait for any of it. PERPLEX Studio is free right now. If you use Claude Code or another coding agent, install it from perplextheworld.com and ask it for something: a launch film, a Reel, a poster, a website.

If you get stuck, or make something you're proud of, reply to this email. A real person reads every one.

PERPLEX Studio
perplextheworld.com`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const HTML = `<div style="font:16px/1.6 -apple-system,Segoe UI,Arial,sans-serif;color:#141414;max-width:540px">${TEXT.split("\n\n")
  .map((p) => `<p>${esc(p).replace(/\n/g, "<br>").replace("perplextheworld.com", '<a href="https://perplextheworld.com/?ref=welcome" style="color:#141414">perplextheworld.com</a>')}</p>`)
  .join("")}</div>`;

async function brevo(env, path, body) {
  const r = await fetch(`https://api.brevo.com/v3/${path}`, {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) console.log(`brevo ${path} ${r.status} ${await r.text()}`);
  return r.ok;
}

async function welcome(env, email) {
  await brevo(env, "contacts", { email, listIds: [Number(env.BREVO_LIST_ID)], updateEnabled: true });
  await brevo(env, "smtp/email", { sender: FROM, replyTo: FROM, to: [{ email }], subject: SUBJECT, textContent: TEXT, htmlContent: HTML, tags: ["welcome"] });
}

export const onRequestGet = ({ env }) => json({ ready: Boolean(env.SIGNUPS) });

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.SIGNUPS) return json({ error: "not set up" }, 503);
  if (new URL(request.headers.get("origin") ?? "http://none").host !== new URL(request.url).host) return json({ error: "wrong site" }, 403);
  const { email } = await request.json().catch(() => ({}));
  const e = String(email ?? "").trim().toLowerCase();
  if (e.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return json({ error: "check the email" }, 400);
  const isNew = (await env.SIGNUPS.get(e)) === null;
  await env.SIGNUPS.put(e, new Date().toISOString());
  // only a first signup gets the welcome; signing up twice doesn't send it again
  if (isNew && env.BREVO_API_KEY && env.BREVO_LIST_ID) waitUntil(welcome(env, e));
  return json({ ok: true });
}
