/* The order panel. One checkout for the whole site: any link to hire/?pack=…#book, any [data-order]
   and any [data-pick] opens it over the page with that package chosen. Five short steps:
   package → what you have → start date → about you → pay. While prices are off the site (quote mode) it is
   package → what you have → about you → send: a request the studio answers with a quote (an order link).
   With no payments or no dates it is also a request (the same /hire endpoint as before). */
(() => {
  const PACK_INFO = {
    film: { name: "Launch film", what: "One film, 15 to 30 seconds, cut for 9:16 and 16:9." },
    kit: { name: "Launch kit", what: "A launch film, 3 Reels and 6 posts and carousels, with a 2-week calendar and captions." },
    monthly: { name: "Monthly studio", what: "4 Reels and 12 posts a month, made in one batch, with the calendar and captions." },
  };
  const HAVE = {
    all: ["Photos and a logo", "We put your real product and brand in every frame."],
    some: ["Some of it", "A logo, a few phone photos, a sketch. We fill in the rest."],
    idea: ["Just the idea", "No logo or photos yet? We'll shape the look for you, from your idea."],
  };
  const IDEA_NOTE = "You bring the idea; we do the thinking. Every order includes a launch look, free: your name set in a typeface we pick for you, with colours to match. With no product to show yet, we make a teaser that sells the idea and collects sign-ups. Want a real logo too? Add the Brand starter below.";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const money = (c, cur = "USD") => (cur === "PHP" ? "₱" : "$") + (c / 100).toLocaleString("en-US");
  const nice = (d) => new Date(d + "T12:00:00+08:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Manila" });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  let info = null, ready = null, paypalLoaded = null, jobId = null;
  const st = { pack: "kit", have: "", addon: false, addonTouched: false, slot: "", ask: false, quote: false, step: 0, offer: null, offerToken: "", manual: null, paid: false };

  // ---------- markup ----------
  const op = document.createElement("dialog");
  op.className = "op";
  op.setAttribute("aria-label", "Your order");
  op.innerHTML = `
    <div class="op-head"><b>Your order</b><button type="button" class="op-close">Close</button></div>
    <ol class="op-steps" aria-hidden="true"></ol>
    <form class="op-body" novalidate>
      <section class="op-step" data-s="pack">
        <h2>Pick a package.</h2>
        <p class="lede" data-pack-p>Fixed prices, paid upfront, all your money back if none of our ideas is right for you.</p>
        <div class="op-cards" data-list="packs"></div>
      </section>
      <section class="op-step" data-s="have" hidden>
        <h2>What do you have so far?</h2>
        <p class="lede">Anything from a full photo shoot to just the idea works.</p>
        <div class="op-cards" data-list="have"></div>
        <p class="op-note" data-note="idea" hidden></p>
        <label class="op-card op-add" data-addon hidden><input type="checkbox" name="addon"><span><b>Add a Brand starter</b><em data-addon-price></em><small>A wordmark, a mark, colours, type and a one-page guide, made first and used in the work. Two extra days.</small></span></label>
      </section>
      <section class="op-step" data-s="date" hidden>
        <h2>Pick a start date.</h2>
        <p class="lede">The clock starts on this date, or when you press Ready on your order page if that's later.</p>
        <div class="op-dates" data-list="dates"></div>
      </section>
      <section class="op-step" data-s="you" hidden>
        <h2 data-you-h>About you.</h2>
        <p class="lede" data-you-p>Two minutes. This is the whole brief; we ask the rest on your order page.</p>
        <div class="op-form">
          <label>Your name<input name="name" autocomplete="name" maxlength="120" required aria-describedby="err-name"><small class="op-err" id="err-name"></small></label>
          <label>Email<input name="email" type="email" autocomplete="email" maxlength="200" required aria-describedby="err-email"><small class="op-err" id="err-email"></small></label>
          <label>Brand or product<input name="brand" maxlength="160" required aria-describedby="err-brand"><small class="op-err" id="err-brand"></small></label>
          <label>Website or Instagram<input name="link" maxlength="300" placeholder="Optional" aria-describedby="err-link"><small class="op-err" id="err-link"></small></label>
          <label class="full">What are you launching?<textarea name="notes" maxlength="3000" placeholder="What it is, who it's for, and when it goes live. Anything you love or hate, too." aria-describedby="err-notes"></textarea><small class="op-err" id="err-notes"></small></label>
          <label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
        </div>
      </section>
      <section class="op-step" data-s="pay" hidden>
        <h2 data-pay-h>Check and pay.</h2>
        <dl class="op-sum" data-sum></dl>
        <p class="op-promise" data-promise>Paid upfront by card or PayPal. If none of our ideas is right for you, you get all your money back; if we're late, 25% or all of it.</p>
        <div class="op-pay" data-pay></div>
        <p class="op-terms">By ordering you agree to our <a href="/terms/" target="_blank">Terms</a>. How we handle your information: <a href="/privacy/" target="_blank">Privacy</a>.</p>
      </section>
      <section class="op-step op-done" data-s="sent" hidden>
        <div class="tick" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#0b0b0b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <h2 data-done-h>Got it.</h2>
        <p class="lede" data-done-p>We'll reply by email within a day with a start date and a link to pay. Nothing is charged until then.</p>
      </section>
      <p class="op-status" role="status" aria-live="polite"></p>
    </form>
    <div class="op-foot">
      <p class="op-total"><span data-line>Launch kit</span><b data-total></b></p>
      <button type="button" class="op-btn ghost" data-back>Back</button>
      <button type="button" class="op-btn" data-next>Continue</button>
    </div>`;
  document.body.append(op);
  const q = (s) => op.querySelector(s);
  const form = q("form"), status = q(".op-status");
  const say = (t, bad) => { status.textContent = t; status.className = "op-status" + (bad ? " bad" : ""); };

  // an order link from the studio has the package, price and date set: the client only checks their details and pays
  // quote mode asks what they need and what they have, but no date: the date comes with the quote
  const flow = () => (st.offer ? ["you", "pay"] : st.quote ? ["pack", "have", "you", "pay"] : st.ask ? ["you", "pay"] : ["pack", "have", "date", "you", "pay"]);
  const NAMES = { pack: "Package", have: "What you have", date: "Start date", you: "About you", pay: st.ask ? "Send" : "Pay" };

  // ---------- data ----------
  function load() {
    ready ??= fetch("/api/slots").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
      info = d;
      const canPay = !!(d && d.pay && d.slots.length);
      st.canPay = canPay;
      render();
      return d;
    });
    return ready;
  }
  const price = (k) => info?.packs?.[k]?.price ?? { film: 25000, kit: 65000, monthly: 49000 }[k];
  const full = (k) => info?.packs?.[k]?.full ?? price(k);
  const addonPrice = () => info?.addons?.starter?.price ?? 35000;

  function render() {
    const packs = q('[data-list="packs"]');
    const tag = (k) => (st.quote ? (k === "monthly" ? "Monthly" : `${info?.packs?.[k]?.days ?? (k === "film" ? 3 : 7)} working days`) : `${full(k) > price(k) ? `<s>${money(full(k))}</s>` : ""}${money(price(k))}${k === "monthly" ? "/mo" : ""}`);
    packs.innerHTML = Object.entries(PACK_INFO).map(([k, p]) => `<label class="op-card"><input type="radio" name="pack" value="${k}"${st.pack === k ? " checked" : ""}><span><b>${p.name}</b><em>${tag(k)}</em><small>${p.what} ${k === "monthly" ? "Delivered at the start of each month." : `Ready in ${info?.packs?.[k]?.days ?? (k === "film" ? 3 : 7)} days.`}</small></span></label>`).join("");
    q('[data-list="have"]').innerHTML = Object.entries(HAVE).map(([k, [t, s]]) => `<label class="op-card"><input type="radio" name="have" value="${k}"${st.have === k ? " checked" : ""}><span><b>${t}</b><small>${s}</small></span></label>`).join("");
    q("[data-note]").textContent = IDEA_NOTE;
    q("[data-addon-price]").textContent = st.quote ? "Quoted with your order" : "+" + money(addonPrice());
    const dates = q('[data-list="dates"]');
    const slots = info?.slots ?? [];
    if (slots.length && !slots.includes(st.slot)) st.slot = slots[0];
    dates.innerHTML = slots.slice(0, 10).map((s) => `<label class="op-card"><input type="radio" name="slot" value="${s}"${st.slot === s ? " checked" : ""}><span>${nice(s)}</span></label>`).join("");
    sync();
  }

  function total() { return st.offer ? st.offer.price : st.ask ? null : price(st.pack) + (st.addon ? addonPrice() : 0); }
  const cur = () => st.offer?.currency ?? "USD";
  function sync() {
    q("[data-note]").hidden = st.have !== "idea";
    q("[data-addon]").hidden = !st.have;
    q('input[name="addon"]').checked = st.addon;
    const t = total();
    q("[data-line]").textContent = st.offer ? `${st.offer.title}, from ${nice(st.offer.slot)}` : st.quote ? PACK_INFO[st.pack].name + (st.addon ? " + Brand starter" : "") : st.ask ? "A bigger job" : PACK_INFO[st.pack].name + (st.addon ? " + Brand starter" : "") + (st.slot && flow().indexOf("date") < st.step ? `, from ${nice(st.slot)}` : "");
    q("[data-total]").textContent = t == null ? (st.quote ? "Quote within a day" : "Quote by email") : t === 0 ? "Free" : money(t, cur()) + (st.pack === "monthly" && !st.offer ? "/mo" : "");
  }

  // ---------- steps ----------
  function show(i, back = false) {
    const f = flow();
    st.step = Math.max(0, Math.min(i, f.length - 1));
    const name = f[st.step];
    for (const s of op.querySelectorAll(".op-step")) {
      const on = s.dataset.s === name;
      s.hidden = !on;
      s.classList.remove("enter", "back");
      if (on && !calm) { void s.offsetWidth; s.classList.add("enter"); if (back) s.classList.add("back"); }
    }
    NAMES.pay = st.ask ? "Send" : "Pay";
    q(".op-steps").innerHTML = f.map((n, k) => `<li class="${k < st.step ? "is-done" : k === st.step ? "is-now" : ""}">${NAMES[n]}</li>`).join("");
    q("[data-back]").hidden = st.step === 0;
    const next = q("[data-next]");
    next.hidden = name === "pay" && !st.ask;
    next.textContent = name === "pay" ? "Send request" : name === "you" ? "Review" : "Continue";
    q(".op-foot").hidden = name === "sent";
    q("[data-pack-p]").textContent = st.quote ? "Pick the closest. We reply within a day with a quote and a start date; nothing is charged until you confirm." : "Fixed prices, paid upfront, all your money back if none of our ideas is right for you.";
    q("[data-you-h]").textContent = st.offer ? "Your order." : st.quote ? "About you." : st.ask ? "Tell us about it." : "About you.";
    drawOffer();
    q("[data-you-p]").textContent = st.offer
      ? "We've filled in what you told us. Check it, change anything that's wrong, then review and pay."
      : st.quote
      ? "Two minutes. Tell us what you're launching and when; we reply within a day with a quote and a start date."
      : st.ask && st.pack === "monthly"
      ? "Monthly studio starts by request: tell us about your brand and what a month should cover, and we reply within a day with a start date and the first month's plan."
      : st.ask && info && !info.pay
      ? "Card payments open soon. Tell us what you're launching and when, and we'll take your order by email within a day."
      : st.ask
      ? (info && !info.slots?.length && info.pay ? "We're fully booked right now. Tell us what you're launching and when, and we'll email you the first free start date." : "Websites, App Store pages, 3D and anything bigger: tell us what you need, and we reply within a day with a price and a date.")
      : "Two minutes. This is the whole brief; we ask the rest on your order page.";
    if (name === "pay") summary();
    op.querySelector(`.op-step[data-s="${name}"] .lede`)?.after(status);
    say("");
    sync();
    q(".op-body").scrollTop = 0;
  }

  const fields = () => Object.fromEntries(new FormData(form));
  // one rule per field, each with the words that fix it
  const RULES = {
    name: (v) => (v ? "" : "Add your name, so we know who we're talking to."),
    email: (v) => (!v ? "Add your email. Your order link goes there." : /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v) ? "" : "That email doesn't look right. Check for typos, like a missing dot."),
    brand: (v) => (v ? "" : "Add the brand or product name. An idea's working name is fine."),
    link: (v) => (!v || /^@[\w.]{2,}$/.test(v) || /^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/i.test(v) ? "" : "Add a full link, like yourbrand.com, or an Instagram handle like @yourbrand. Or leave it empty."),
    notes: (v) => (!st.ask || v.length >= 10 ? "" : "Tell us a little about it: what it is and what you need."),
  };
  function checkField(name, show = true) {
    const input = form.elements[name], msg = RULES[name](input.value.trim());
    if (show) {
      input.toggleAttribute("aria-invalid", !!msg);
      const box = q(`#err-${name}`);
      box.textContent = msg;
      box.classList.toggle("on", !!msg);
    }
    return !msg;
  }
  const validYou = (show = false) => Object.keys(RULES).map((n) => checkField(n, show)).every(Boolean);
  for (const n of Object.keys(RULES)) {
    // leaving a field checks what was typed; an empty field waits for Continue
    form.elements[n].addEventListener("blur", () => { if (form.elements[n].value.trim()) checkField(n); });
    form.elements[n].addEventListener("input", () => { if (form.elements[n].hasAttribute("aria-invalid")) checkField(n); });
  }

  function check(name) {
    if (name === "have" && !st.have) return "Pick the one closest to where you are.";
    if (name === "date" && !st.slot) return "Pick a start date.";
    if (name === "you" && !validYou(true)) {
      const bad = form.querySelector('[aria-invalid]');
      bad?.focus({ preventScroll: true });
      bad?.closest("label")?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      return "-";
    }
    return "";
  }

  function summary() {
    const d = fields();
    const rows = st.offer
      ? [["Order", st.offer.title], ["Starts", nice(st.offer.slot)], ["For", `${d.brand} · ${d.email}`]]
      : st.quote
      ? [["You need", PACK_INFO[st.pack].name + (st.addon ? " + Brand starter" : "")], ["You have", HAVE[st.have]?.[0] ?? ""], ["For", `${d.brand} · ${d.email}`]]
      : st.ask
      ? [["Brand", d.brand], ["Email", d.email]]
      : [["Package", PACK_INFO[st.pack].name], ...(st.addon ? [["Add-on", "Brand starter"]] : []), ["You have", HAVE[st.have]?.[0] ?? ""], ["Starts", nice(st.slot)], ["For", `${d.brand} · ${d.email}`]];
    q("[data-sum]").innerHTML = rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("") + (st.ask ? "" : `<dt class="tot">Total</dt><dd class="tot">${total() === 0 ? "Free" : money(total(), cur())}${st.pack === "monthly" && !st.offer ? " for the first month" : ""}</dd>`);
    const free = total() === 0;
    q("[data-pay-h]").textContent = st.ask ? "Check and send." : free ? "Check and confirm." : "Check and pay.";
    q("[data-promise]").textContent = st.quote ? "Nothing is charged now. We reply within a day with a quote. You'll see our ideas before we make anything, and if none is right, you get all your money back." : st.ask ? "Nothing is charged now. We reply within a day." : free ? "Nothing to pay: this one is on us. Your order page opens as soon as you confirm." : "Paid upfront. If none of our ideas is right for you, you get all your money back; if we're late, 25% or all of it. Dates count working days.";
    if (!st.ask) showPay();
    else q("[data-pay]").innerHTML = "";
  }

  // ---------- paying ----------
  async function post(url, body) {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(data.error || "That didn't go through."); e.status = r.status; throw e; }
    return data;
  }
  const body = () => (st.offer ? { ...fields(), offer: st.offerToken, have: "some" } : { ...fields(), pack: st.pack, have: st.have, addon: st.addon ? "starter" : "", slot: st.slot });
  const book = async () => { const r = await post("/api/book", body()); jobId = r.jobId; return r.orderId; };
  const paid = async (orderId) => { say(total() === 0 ? "Confirmed. Opening your order…" : "Payment received. Opening your order…"); const r = await post("/api/pay", { jobId, orderId }); location.href = r.url; };
  const failed = (err) => { say(err.message, true); if (err.status === 409 && !st.offer) { ready = null; load().then(() => show(flow().indexOf("date"), true)); } };

  // GCash or bank transfer: the details, the exact amount and a reference; they press "I've sent it" and the studio confirms by hand
  function drawManual(pp) {
    const ways = Object.entries(st.manual).map(([k, v]) => [k, v]);
    const ref = `${fields().brand || st.offer.brand}`.replace(/[^\w ]+/g, "").trim().slice(0, 24) + " " + st.offerToken.slice(0, 6).toUpperCase();
    const box = document.createElement("div"); box.className = "op-manual";
    const tabs = ways.length > 1 ? `<div class="op-tabs" role="tablist">${ways.map(([k], i) => `<button type="button" role="tab" data-way="${k}" aria-selected="${i === 0}">${k === "gcash" ? "GCash" : "Bank transfer"}</button>`).join("")}</div>` : "";
    box.innerHTML = `<p class="op-manual-k">Pay by ${ways.length > 1 ? "GCash or bank transfer" : ways[0][0] === "gcash" ? "GCash" : "bank transfer"}</p>${tabs}<dl class="op-sum" data-way-box></dl><p class="op-manual-n">Send exactly ${esc(money(total(), cur()))} and put the reference in the note. Then press the button: we check it by hand, usually within a few hours, and email your order page link. Your start date is held until then.</p><button type="button" class="op-btn" data-sent style="width:100%">I've sent ${esc(money(total(), cur()))}</button>`;
    let way = ways[0][0];
    const fill = () => {
      const v = st.manual[way];
      const rows = way === "gcash" ? [["GCash", v.number], ["Name", v.name], ["Amount", money(total(), cur())], ["Reference", ref]] : [["Bank", v.bank], ["Account name", v.name], ["Account number", v.number], ["Amount", money(total(), cur())], ["Reference", ref]];
      box.querySelector("[data-way-box]").innerHTML = rows.filter(([, b]) => b).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("");
      for (const b of box.querySelectorAll("[data-way]")) b.setAttribute("aria-selected", b.dataset.way === way);
    };
    box.addEventListener("click", async (e) => {
      const tab = e.target.closest("[data-way]"); if (tab) { way = tab.dataset.way; fill(); return; }
      const btn = e.target.closest("[data-sent]"); if (!btn) return;
      btn.disabled = true; say("Sending…");
      try {
        await post("/api/book", { ...body(), method: way });
        st.paid = true; doneScreen("Thanks. We're checking it.", `We check ${way === "gcash" ? "GCash" : "bank"} payments by hand, usually within a few hours and always within a working day. Then we email your order page link to ${fields().email}. Your start date is held for you until then.`);
      } catch (err) { btn.disabled = false; failed(err); }
    });
    fill(); pp.append(box);
  }
  function doneScreen(h, p) {
    for (const s of op.querySelectorAll(".op-step")) s.hidden = s.dataset.s !== "sent";
    q("[data-done-h]").textContent = h; q("[data-done-p]").textContent = p;
    q(".op-foot").hidden = true; q(".op-steps").innerHTML = ""; say("");
  }

  async function showPay() {
    const pp = q("[data-pay]");
    if (pp.dataset.ready) return;
    if (st.offer && st.manual && total() > 0) {
      pp.innerHTML = ""; drawManual(pp); pp.dataset.ready = 1;
      if (!info.pay) return;
      if (info.pay.mode === "mock") {
        const or = document.createElement("p"); or.className = "op-or"; or.textContent = "Or pay by card (test mode)"; pp.append(or);
        const b = document.createElement("button"); b.type = "button"; b.className = "op-btn ghost"; b.style.width = "100%"; b.textContent = "Pay (test mode)"; pp.append(b);
        b.onclick = async () => { b.disabled = true; try { await paid(await book()); } catch (err) { b.disabled = false; failed(err); } };
        return;
      }
      const or = document.createElement("p"); or.className = "op-or"; or.textContent = "Or pay by card or PayPal"; pp.append(or);
      const box = document.createElement("div"); pp.append(box);
      try { await loadPayPal(); } catch { return; }
      paypal.Buttons({ style: { layout: "vertical", color: "black", shape: "pill", label: "pay" }, createOrder: () => book().catch((err) => { failed(err); throw err; }), onApprove: (data) => paid(data.orderID).catch((err) => say(err.message + " You weren't charged twice; email studio@perplextheworld.com and we'll sort it.", true)), onError: () => say("The payment didn't go through. Nothing was charged; try again.", true) }).render(box);
      return;
    }
    if (total() === 0 || info.pay?.mode === "mock") {
      pp.innerHTML = `<button class="op-btn" type="button" style="width:100%">${total() === 0 ? "Confirm order" : "Pay (test mode)"}</button>`;
      pp.querySelector("button").onclick = async (e) => { e.currentTarget.disabled = true; try { await paid(await book()); } catch (err) { e.currentTarget.disabled = false; failed(err); } };
      pp.dataset.ready = 1; return;
    }
    if (!window.paypal) pp.innerHTML = '<p class="op-pay-wait"><i></i>Loading secure payment…</p>';
    try { await loadPayPal(); } catch { return say("The payment box didn't load. Try again, or email studio@perplextheworld.com.", true); }
    paypal.Buttons({
      style: { layout: "vertical", color: "black", shape: "pill", label: "pay" },
      createOrder: () => book().catch((err) => { failed(err); throw err; }),
      onApprove: (data) => paid(data.orderID).catch((err) => say(err.message + " You weren't charged twice; email studio@perplextheworld.com and we'll sort it.", true)),
      onError: () => say("The payment didn't go through. Nothing was charged; try again.", true),
    }).render(pp).then(() => pp.querySelector(".op-pay-wait")?.remove());
    pp.dataset.ready = 1;
  }
  // PayPal's code is large: fetch it in the background as soon as the panel knows payments are on,
  // so the buttons are ready by the time someone reaches the last step
  function loadPayPal() {
    if (!info?.pay || info.pay.mode === "mock" || total() === 0) return Promise.resolve();
    paypalLoaded ??= new Promise((ok, no) => {
      for (const h of ["https://www.paypal.com", "https://www.paypalobjects.com"]) document.head.append(Object.assign(document.createElement("link"), { rel: "preconnect", href: h, crossOrigin: "" }));
      const s = document.createElement("script");
      s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(info.pay.clientId)}&currency=${cur()}&intent=capture&components=buttons&enable-funding=card`;
      s.async = true; s.onload = ok; s.onerror = () => { paypalLoaded = null; no(); }; document.head.append(s);
    });
    return paypalLoaded;
  }

  async function sendRequest() {
    const btn = q("[data-next]"); btn.disabled = true; say("Sending…");
    const d = fields();
    try {
      await post("/hire", { ...d, pack: st.quote ? PACK_INFO[st.pack].name + (st.addon ? " + Brand starter" : "") : st.ask ? (st.pack === "monthly" ? "Monthly studio" : "Bigger job, or not sure") : PACK_INFO[st.pack].name, notes: [d.notes, st.have ? `Has: ${HAVE[st.have][0]}` : "", st.quote && st.addon ? "Wants the Brand starter too." : ""].filter(Boolean).join("\n\n") });
      show(flow().length); // past the end: the thank-you
      doneScreen("Got it.", st.quote ? "We'll reply by email within a day with a quote, a start date and a link to confirm. Nothing is charged until then." : "We'll reply by email within a day with a start date and a link to pay. Nothing is charged until then.");
    } catch { say("That didn't send. Email us at studio@perplextheworld.com instead.", true); }
    finally { btn.disabled = false; }
  }

  // ---------- events ----------
  form.addEventListener("change", (e) => {
    const t = e.target;
    if (t.name === "pack") { st.pack = t.value; if (!st.offer) st.ask = st.quote || st.pack === "monthly" || !st.canPay; }
    if (t.name === "have") {
      st.have = t.value;
      // just the idea: bring the note and the Brand starter into view
      if (t.value === "idea") requestAnimationFrame(() => q("[data-addon]").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }));
    }
    if (t.name === "addon") { st.addon = t.checked; st.addonTouched = true; }
    if (t.name === "slot") st.slot = t.value;
    if (["pack", "addon"].includes(t.name)) q("[data-pay]").removeAttribute("data-ready");
    sync();
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); next(); });
  function next() {
    const name = flow()[st.step];
    const err = check(name);
    if (err) { if (err !== "-") say(err, true); else say(""); return; }
    if (name === "pay") return st.ask ? sendRequest() : null;
    if (name === "you") q("[data-pay]").removeAttribute("data-ready"), (q("[data-pay]").innerHTML = "");
    show(st.step + 1);
  }
  q("[data-next]").addEventListener("click", next);
  q("[data-back]").addEventListener("click", () => show(st.step - 1, true));
  q(".op-close").addEventListener("click", close);
  op.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  op.addEventListener("click", (e) => { if (e.target === op) close(); });

  function close() {
    op.classList.remove("in");
    setTimeout(() => op.close(), calm ? 0 : 480);
    if (/#(book|order)$/.test(location.hash)) history.replaceState(null, "", location.pathname);
  }

  // the order the studio set, shown above the details
  function drawOffer() {
    let box = q("[data-offer]");
    if (!st.offer) { box?.remove(); return; }
    if (!box) { box = document.createElement("div"); box.className = "op-offer"; box.dataset.offer = ""; q('.op-step[data-s="you"] .lede').before(box); }
    const o = st.offer, until = new Date(o.expires).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    box.innerHTML = `<p class="op-offer-k">From the studio</p><b>${esc(o.title)}</b><p>${o.price ? money(o.price, o.currency) : "Free"} · starts ${esc(nice(o.slot))} · ready in ${o.days} working day${o.days === 1 ? "" : "s"}</p>${o.note ? `<blockquote>${esc(o.note)}</blockquote>` : ""}<p class="op-offer-hold">We're holding this date for you until ${esc(until)}.</p>`;
  }
  async function openOffer(token) {
    st.offerToken = token; st.ask = false;
    if (!op.open) op.showModal();
    requestAnimationFrame(() => op.classList.add("in"));
    let d;
    try { const r = await fetch(`/api/offer?t=${encodeURIComponent(token)}`); d = await r.json(); if (!r.ok) throw new Error(d.error); }
    catch (err) {
      st.offer = null; st.ask = true; show(0);
      q("[data-you-h]").textContent = "This link can't be used.";
      q("[data-you-p]").textContent = err.message || "Write to studio@perplextheworld.com and we'll sort it out.";
      q(".op-form").hidden = true; q(".op-foot").hidden = true;
      return;
    }
    st.manual = d.manual || null;
    if (!d.pay && !d.manual && d.offer.price > 0) { st.offer = null; st.ask = true; show(0); q("[data-you-h]").textContent = "Almost ready."; q("[data-you-p]").textContent = "Payments aren't switched on yet. Write to studio@perplextheworld.com and we'll take it from there."; q(".op-form").hidden = true; q(".op-foot").hidden = true; return; }
    st.offer = d.offer; st.quote = false; info = { ...(info || {}), pay: d.pay, slots: [d.offer.slot] }; st.slot = d.offer.slot; st.have = "some";
    q(".op-form").hidden = false;
    for (const k of ["name", "email", "brand", "link", "notes"]) if (form.elements[k] && d.offer[k]) form.elements[k].value = d.offer[k];
    show(0);
    loadPayPal().catch(() => {});
  }

  // pack: the package a button was for, or nothing for a general "Start an order"
  async function open(pack) {
    st.offer = null; st.offerToken = ""; st.manual = null; q("[data-offer]")?.remove(); q(".op-form").hidden = false;
    st.ask = pack === "ask" || pack === "monthly"; // monthly is by request for now
    if (PACK_INFO[pack]) st.pack = pack;
    if (!op.open) op.showModal();
    requestAnimationFrame(() => op.classList.add("in"));
    show(0);
    const d = await load();
    st.quote = !!d?.quotes && pack !== "ask";         // prices off the site: a quote request that still asks what they need
    if (st.quote) st.ask = true;
    if (!st.ask && !st.canPay) st.ask = true;          // no payments or no dates: a request instead
    if (!st.ask) loadPayPal().catch(() => {});
    render();
    show((!st.ask || st.quote) && PACK_INFO[pack] ? 1 : 0); // a button for one package: that question is answered
  }
  window.openOrder = open;

  // any Book button on the site opens the panel
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href*='#book'], a[href*='#order'], [data-order], [data-pick]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const href = a.getAttribute("href") || "";
    if (href && !/hire\/|^\?|^#|^\.\.\/hire|^\/hire/.test(href)) return;
    e.preventDefault();
    const fromUrl = href ? new URL(href, location.href).searchParams.get("pack") : null;
    open(a.dataset.order || a.dataset.pick || fromUrl || "");
  });
  // a shared link (…/hire/?pack=film#book) opens it on arrival
  const offerToken = new URLSearchParams(location.search).get("offer");
  if (offerToken) openOffer(offerToken);
  else if (/#(book|order)$/.test(location.hash)) open(new URLSearchParams(location.search).get("pack") || "");
  else setTimeout(load, 2500); // fetch prices and dates quietly, so the panel opens filled
})();
