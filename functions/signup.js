// Cloudflare Pages Function: the "Tell me first" list.
// Needs a KV namespace bound as SIGNUPS. With BREVO_API_KEY and BREVO_LIST_ID set, each new
// signup is also added to the Brevo list and gets the welcome email from studio@.
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const FROM = { name: "PERPLEX Studio", email: "studio@perplextheworld.com" };
const SUBJECT = "You're on the list";
const TEXT = `Thanks for signing up. You'll hear from us when there's something worth your time, and not before.

What's coming:
- 12 January: we launch on Product Hunt. We'll remind you before, and send the link on the day.
- New work from the studio, as we make it.

You don't have to wait for any of it. The toolkit the studio runs on is free right now: if you use Claude Code or another coding agent, add it from perplextheworld.com and ask for something, like a launch film, a Reel, a poster or a website. Or hire the studio, and we'll make it for you.

If you get stuck, or make something you're proud of, reply to this email. A real person reads every one.

PERPLEX Studio
perplextheworld.com

You're getting this because you signed up at perplextheworld.com. To be taken off the list, reply "stop".`;
// The email, in the site's look: charcoal and paper, lime as the accent, Archivo where the inbox
// allows web fonts (Apple Mail), heavy Helvetica or Arial elsewhere. Tables and inline styles,
// because that is what every inbox renders the same.
const SITE = "https://perplextheworld.com";
const INK = "#0b0b0b", PAPER = "#f5f4ef", GREY = "#66645d", LIME = "#d4ff3a";
const SANS = "Archivo,'Helvetica Neue',Helvetica,Arial,sans-serif";
const HEAD = `font-family:${SANS};font-weight:800;font-stretch:112%;letter-spacing:-0.04em;`;
const P = `margin:0 0 18px;font-family:${SANS};font-size:17px;line-height:1.6;color:${INK};`;
const link = (href, text) => `<a href="${href}" style="color:${INK};text-decoration:underline">${text}</a>`;
const HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${SUBJECT}</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap" rel="stylesheet">
<style>@media (max-width:620px){.pad{padding-left:24px!important;padding-right:24px!important}.h1{font-size:40px!important}.hide{display:none!important}.card{width:100%!important}}</style></head>
<body style="margin:0;padding:0;background:${PAPER}">
<div style="display:none;max-height:0;overflow:hidden">You'll hear from us on launch day, 12 January. The toolkit is free right now.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER}"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:${PAPER}">
<tr><td style="background:${INK};border-radius:20px 20px 0 0;padding:22px 32px" class="pad">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
  <td><a href="${SITE}/?ref=welcome" style="text-decoration:none"><img src="${SITE}/icon.png" width="40" height="40" alt="PERPLEX" style="display:inline-block;vertical-align:middle;border:0;border-radius:10px">
  <span style="${HEAD}font-size:18px;color:${PAPER};vertical-align:middle;padding-left:10px;letter-spacing:-0.02em;white-space:nowrap">PERPLEX Studio</span></a></td>
  <td align="right" class="hide" style="white-space:nowrap;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:0.14em;color:${LIME}">PERPLEX THE WORLD</td>
  </tr></table></td></tr>
<tr><td style="background:${INK};line-height:0"><img src="${SITE}/email/hero.jpg" width="600" alt="The Earth, drawn in lime lines" style="display:block;width:100%;height:auto;border:0"></td></tr>
<tr><td style="background:#ffffff;padding:44px 40px 12px" class="pad">
  <h1 class="h1" style="margin:0 0 22px;${HEAD}font-size:48px;line-height:0.95;color:${INK}">You're on<br>the list.</h1>
  <p style="${P}">Thanks for signing up. You'll hear from us when there's something worth your time, and not before.</p>
</td></tr>
<tr><td style="background:#ffffff;padding:4px 40px 8px" class="pad">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  <tr><td width="78" valign="top" style="padding:0 0 14px"><span style="display:inline-block;background:${LIME};color:${INK};font-family:${SANS};font-size:12px;font-weight:800;letter-spacing:0.06em;padding:6px 10px;border-radius:99px">12 JAN</span></td>
  <td valign="top" style="padding:3px 0 14px;font-family:${SANS};font-size:16px;line-height:1.5;color:${INK}">We launch on Product Hunt. We'll remind you before, and send the link on the day.</td></tr>
  <tr><td width="78" valign="top" style="padding:0 0 14px"><span style="display:inline-block;background:${INK};color:${PAPER};font-family:${SANS};font-size:12px;font-weight:800;letter-spacing:0.06em;padding:6px 10px;border-radius:99px">SOON</span></td>
  <td valign="top" style="padding:3px 0 14px;font-family:${SANS};font-size:16px;line-height:1.5;color:${INK}">New work from the studio, as we make it.</td></tr>
  </table></td></tr>
<tr><td style="background:#ffffff;padding:18px 40px 8px" class="pad">
  <p style="${P}">You don't have to wait for any of it. The toolkit the studio runs on is free right now: if you use Claude Code or another coding agent, add it and ask for something, like a launch film, a Reel, a poster or a website. Or hire the studio, and we'll make it for you.</p>
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 26px"><tr><td style="background:${INK};border-radius:30px">
  <a href="${SITE}/?ref=welcome#toolkit" style="display:inline-block;padding:16px 30px;font-family:${SANS};font-size:17px;font-weight:700;color:${PAPER};text-decoration:none">Get the free toolkit</a></td></tr></table>
  <p style="${P}color:${GREY}">If you get stuck, or make something you're proud of, reply to this email. A real person reads every one.</p>
</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 20px 20px;padding:0 40px 40px" class="pad">
  <p style="margin:0;${HEAD}font-size:22px;color:${INK}">PERPLEX Studio</p></td></tr>
<tr><td style="padding:24px 40px 8px;font-family:${SANS};font-size:13px;line-height:1.6;color:${GREY}" class="pad">
  ${link(`${SITE}/?ref=welcome`, "perplextheworld.com")} &nbsp;·&nbsp; ${link("https://www.instagram.com/perplextheworld/", "Instagram")} &nbsp;·&nbsp; ${link("https://www.tiktok.com/@perplextheworld", "TikTok")} &nbsp;·&nbsp; ${link("https://github.com/pjgrspe/perplex-studio", "GitHub")}<br>
  You're getting this because you signed up at perplextheworld.com. To be taken off the list, reply "stop".</td></tr>
</table></td></tr></table></body></html>`;
export const welcomeEmail = { subject: SUBJECT, text: TEXT, html: HTML };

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
