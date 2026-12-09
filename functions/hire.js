// Cloudflare Pages Function: the "Book a slot" form on /hire.
// Keeps each request in the SIGNUPS KV namespace (key "hire:<time>:<email>") and, with BREVO_API_KEY
// set, emails it to studio@ with the client as reply-to, so answering the email answers the client.
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const STUDIO = { name: "PERPLEX Studio", email: "studio@perplextheworld.com" };
const FIELDS = { name: 120, email: 200, brand: 160, link: 300, pack: 80, deadline: 120, notes: 3000 };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export async function onRequestPost({ request, env, waitUntil }) {
  if (new URL(request.headers.get("origin") ?? "http://none").host !== new URL(request.url).host) return json({ error: "wrong site" }, 403);
  const body = await request.json().catch(() => ({}));
  // the hidden field only bots fill in: answer as if it worked, keep nothing
  if (String(body.website ?? "").trim()) return json({ ok: true });
  const f = {};
  for (const [k, max] of Object.entries(FIELDS)) f[k] = String(body[k] ?? "").trim().slice(0, max);
  f.email = f.email.toLowerCase();
  if (!f.name || !f.brand || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return json({ error: "missing fields" }, 400);
  if (!env.SIGNUPS && !env.BREVO_API_KEY) return json({ error: "not set up" }, 503);

  const at = new Date().toISOString();
  if (env.SIGNUPS) await env.SIGNUPS.put(`hire:${at}:${f.email}`, JSON.stringify({ ...f, at }));
  if (env.BREVO_API_KEY) {
    const rows = Object.entries(f).map(([k, v]) => `${k}: ${v || "-"}`).join("\n");
    const html = `<table cellpadding="6" style="font-family:Arial,sans-serif;font-size:15px">${Object.entries(f)
      .map(([k, v]) => `<tr><td style="color:#66645d;vertical-align:top">${k}</td><td>${esc(v || "-").replace(/\n/g, "<br>")}</td></tr>`)
      .join("")}</table><p style="font-family:Arial,sans-serif;font-size:15px"><a href="${new URL(request.url).origin}/studio/#requests">Send them an order link from the studio</a></p>`;
    waitUntil(
      fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          sender: STUDIO,
          to: [STUDIO],
          replyTo: { email: f.email, name: f.name },
          subject: `Hire request: ${f.brand} (${f.pack || "package not picked"})`,
          textContent: `New request, ${at}\n\n${rows}\n\nSend them an order link from the studio: ${new URL(request.url).origin}/studio/#requests`,
          htmlContent: html,
          tags: ["hire"],
        }),
      }).then(async (r) => {
        if (!r.ok) console.log(`brevo hire ${r.status} ${await r.text()}`);
      }),
    );
  }
  return json({ ok: true });
}
