/* The idea board. One full-screen view of the ideas for an order, shared by the client's order page
   and the studio's "Preview as client". IdeaBoard.open({ brand, ideas, pick, fileUrl, preview, onPick, onMix, onNone, onAsk }).
   onPick/onMix/onNone return a promise; the board closes when it resolves. */
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let root = null, lastFocus = null;

  function close() {
    if (!root) return;
    root.querySelectorAll("audio").forEach((a) => a.pause());
    const r = root; root = null;
    r.classList.remove("in");
    setTimeout(() => r.remove(), calm ? 0 : 300);
    document.documentElement.style.overflow = "";
    lastFocus?.focus?.();
  }

  function open(o) {
    close();
    lastFocus = document.activeElement;
    const list = o.ideas.list, picked = o.pick?.kind === "pick" ? o.pick.id : null, done = !!picked;
    // the same board shows ideas (pick the one to make) or looks (pick the brand direction)
    const round = o.ideas.round ?? 1;
    const L = o.kind === "logos"
      ? { many: "logos", one: "logo", Name: "Logo", forWho: round > 1 ? `Your logo, round ${round}` : `Logo sketches for ${o.brand}`, fields: [["The route", "length"], ["Built from", "look"], ["Colours", "line"]], strip: "At every size, and in use", go: round > 1 ? "Finish this one" : "Develop this one",
          sure: (t) => (round > 1 ? { title: `Finish “${t}”?`, body: "We'll finish this version: every lockup and colourway, and the rest of your look built around it.", go: "Yes, finish it" } : { title: `Develop “${t}”?`, body: "We'll finish this direction three ways, each as a full look: the mark refined, with its colours, type and patterns, on your own product. You pick one.", go: "Yes, develop it" }),
          mix: { title: "Combine two?", eg: "e.g. the letter of Logo 02 with the shape of Logo 04" },
          after: (t) => `You picked "${t}". ${round > 1 ? "The rest of your look comes next" : "Your looks come next, each finishing it its own way"}, in Messages.`, wait: "",
          none: { link: "None of these feel right? Tell us what's missing.", title: "None of these feel right?", body: "Tell us what's missing or what you'd like instead, and we'll sketch new ones.", field: "What's missing? (optional)", go: "Send to the studio", danger: false } }
      : o.kind === "looks"
      ? { many: "looks", one: "look", Name: "Look", forWho: `Looks for ${o.brand}`, fields: [["Type", "length"], ["Colour", "look"], ["The mark", "line"]], strip: "The look up close", go: "Pick this look",
          sure: (t) => ({ title: `Go with “${t}”?`, body: "Everything from here is built in this look: your new brand, then the ideas and the work. Small changes are still fine later.", go: "Yes, this look" }),
          mix: { title: "Mix two looks?", eg: "e.g. the type of Look 01 with the colours of Look 02" },
          after: (t) => `You picked "${t}". Your ideas come next, in Messages.`, wait: "",
          none: { link: "None of these feel right? Tell us what's missing.", title: "None of these feel right?", body: "Tell us what's missing or what you'd like instead, and we'll make new ones.", field: "What's missing? (optional)", go: "Send to the studio", danger: false } }
      : { many: "ideas", one: "idea", Name: "Idea", forWho: `Ideas for ${o.brand}`, fields: [["Length", "length"], ["The look", "look"], ["A line from it", "line"]], strip: "How it plays", go: "Make this one",
          sure: (t) => ({ title: `Make “${t}”?`, body: "We start making it straight away, and the clock runs again. Picking means this idea is the one, so the money-back for ideas ends here. The on-time promise stays: if we're late, you get 25% back, and more than 2 working days late, all your money back and you keep the work.", go: "Yes, make it" }),
          mix: { title: "Mix two ideas?", eg: "e.g. the opening of Idea 01 with the ending of Idea 02" },
          after: (t) => `You picked "${t}". Your draft comes next, in Messages.`, wait: "Your draft date is on hold until you pick. ",
          none: { link: "None of these right? Tell us, and you get all your money back.", title: "None of these right?", body: "That's what the promise is for: you get all your money back. If you'd like, tell us what was missing. It helps us.", field: "What was missing? (optional)", go: "Ask for my refund", danger: true } };
    root = el("div", "ib");
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", L.forWho);

    const head = el("div", "ib-head");
    const ttl = el("div", "ib-ttl");
    ttl.append(el("small", "", o.preview ? "Preview: what the client sees" : L.forWho), el("b", "", done ? "Your pick" : list.length > 1 ? `${list.length} ${L.many}. Pick one.` : `Your ${L.one}`));
    const count = el("span", "ib-count", `1 / ${list.length}`);
    const x = el("button", "ib-x", "Close"); x.type = "button"; x.onclick = close;
    head.append(ttl, count, x);
    const tabs = el("div", "ib-tabs"); tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", `The ${L.many}`);
    list.forEach((idea, i) => {
      const t = el("button", "ib-tab" + (picked === idea.id ? " picked" : "")); t.type = "button"; t.setAttribute("role", "tab");
      t.append(el("b", "", String(i + 1)), idea.title); t.setAttribute("aria-current", i === 0); t.onclick = () => go(i);
      tabs.append(t);
    });

    const track = el("div", "ib-track");
    list.forEach((idea, i) => track.append(card(idea, i)));

    const foot = el("div", "ib-foot");
    const nav = el("div", "ib-nav");
    const prev = el("button", "ib-arrow", "←"), next = el("button", "ib-arrow", "→");
    prev.type = next.type = "button"; prev.setAttribute("aria-label", `Previous ${L.one}`); next.setAttribute("aria-label", `Next ${L.one}`);
    nav.append(prev, next);
    const fine = el("p", "ib-fine");
    if (done) fine.textContent = L.after(o.pick.title);
    else {
      if (L.wait) fine.append(L.wait);
      const none = el("button", "ib-link", L.none.link); none.type = "button";
      none.onclick = () => sheet({ ...L.none, send: (note) => o.onNone?.(note) });
      fine.append(none);
    }
    foot.append(fine, list.length > 1 ? nav : el("span"));
    if (list.length < 2) { tabs.innerHTML = ""; tabs.style.padding = "0"; } // one item: no tabs, but the row stays so the layout holds
    root.append(head, tabs, track, foot);

    function card(idea, i) {
      const c = el("article", "ib-card" + (o.kind === "logos" ? " ib-logo" : "") + (picked && picked !== idea.id ? " dim" : "") + (picked === idea.id ? " chosen" : ""));
      c.setAttribute("aria-label", `${L.Name} ${i + 1}: ${idea.title}`);
      const fig = el("div", "ib-key");
      if (idea.key) { const im = el("img"); im.src = o.fileUrl(idea.key.key); im.alt = `Key frame for ${idea.title}`; im.loading = i ? "lazy" : "eager"; fig.append(im); }
      if (picked === idea.id) fig.append(el("span", "ib-badge", "Your pick"));
      const txt = el("div", "ib-txt");
      txt.append(el("span", "ib-n", `${L.Name} ${String(i + 1).padStart(2, "0")}`), el("h2", "", idea.title));
      if (idea.pitch) txt.append(el("p", "ib-pitch", idea.pitch));
      const dl = el("dl");
      for (const [k, f] of L.fields) { const v = f === "line" && idea.line && o.kind !== "looks" ? `“${idea.line}”` : idea[f]; if (v) dl.append(el("dt", "", k), el("dd", "", v)); }
      if (dl.children.length) txt.append(dl);
      if (idea.music) txt.append(player(o.fileUrl(idea.music.key)));
      if (!done) {
        const acts = el("div", "ib-acts");
        const make = el("button", "ib-btn", L.go); make.type = "button";
        make.onclick = () => sheet({ ...L.sure(idea.title), field: "Anything to add for us? (optional)", send: (note) => o.onPick?.(idea, note) });
        const ask = el("button", "ib-btn ghost", "Ask about it"); ask.type = "button";
        ask.onclick = () => { close(); o.onAsk?.(idea); };
        acts.append(make, ask);
        if (list.length > 1) {
          const mix = el("button", "ib-btn ghost", "Mix them"); mix.type = "button";
          mix.onclick = () => sheet({
            title: L.mix.title,
            body: "Tell us which parts you like from each. We'll reply in Messages before we start.",
            field: L.mix.eg, required: true, go: "Send to the studio",
            send: (note) => o.onMix?.(note),
          });
          acts.append(mix);
        }
        txt.append(acts);
      }
      const top = el("div", "ib-top"); top.append(fig, txt); c.append(top);
      if (idea.frames?.length) {
        const strip = el("ol", "ib-frames");
        strip.setAttribute("aria-label", L.strip);
        idea.frames.forEach((f, n) => {
          const li = el("li"); const im = el("img"); im.src = o.fileUrl(f.key); im.alt = f.cap || `Frame ${n + 1}`; im.loading = "lazy";
          li.append(im, el("span", "", f.cap || ""));
          strip.append(li);
        });
        const wrap = el("div", "ib-strip"); wrap.append(el("h3", "", L.strip), strip); c.append(wrap);
      }
      return c;
    }

    function player(src) {
      const box = el("div", "ib-music"); const a = el("audio"); a.src = src; a.preload = "none";
      const b = el("button", "ib-play"); b.type = "button"; b.setAttribute("aria-label", "Play the music");
      const lab = el("span", "", "Hear the music");
      const bar = el("span", "ib-prog"); const fill = el("i"); bar.append(fill);
      b.onclick = () => { root.querySelectorAll("audio").forEach((x) => x !== a && x.pause()); a.paused ? a.play() : a.pause(); };
      a.onplay = () => { box.classList.add("on"); b.setAttribute("aria-label", "Pause the music"); };
      a.onpause = () => { box.classList.remove("on"); b.setAttribute("aria-label", "Play the music"); };
      a.ontimeupdate = () => { fill.style.width = `${(100 * a.currentTime) / (a.duration || 1)}%`; };
      box.append(b, lab, bar, a);
      return box;
    }

    // a small confirm sheet over the board
    function sheet({ title, body, field, go, send, required, danger }) {
      const s = el("div", "ib-sheet"); const box = el("form", "ib-sheet-box");
      box.append(el("h3", "", title), el("p", "", body));
      const ta = el("textarea"); ta.placeholder = field; ta.rows = 3; ta.maxLength = 2000; box.append(ta);
      const err = el("p", "ib-err"); err.setAttribute("role", "alert");
      const row = el("div", "ib-acts");
      const yes = el("button", "ib-btn" + (danger ? " danger" : ""), go); yes.type = "submit";
      const no = el("button", "ib-btn ghost", "Back"); no.type = "button"; no.onclick = () => s.remove();
      row.append(yes, no); box.append(err, row); s.append(box); root.append(s);
      requestAnimationFrame(() => s.classList.add("in"));
      ta.focus();
      box.onsubmit = async (e) => {
        e.preventDefault();
        if (required && !ta.value.trim()) { err.textContent = "Write a line first, so we know what to mix."; ta.focus(); return; }
        if (o.preview) { err.textContent = "Preview: the client's answer would go to you here."; return; }
        yes.disabled = true; yes.textContent = "Sending…";
        try { await send(ta.value.trim()); close(); }
        catch (x) { err.textContent = x.message || "That didn't send. Try again."; yes.disabled = false; yes.textContent = go; }
      };
      s.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); s.remove(); } };
    }

    // paging
    const at = () => Math.round(track.scrollLeft / (track.firstChild?.offsetWidth || 1));
    const go = (n) => { n = Math.max(0, Math.min(list.length - 1, n)); track.scrollTo({ left: n * track.clientWidth, behavior: calm ? "auto" : "smooth" }); };
    prev.onclick = () => go(at() - 1); next.onclick = () => go(at() + 1);
    track.addEventListener("scroll", () => { const n = at(); count.textContent = `${n + 1} / ${list.length}`; prev.disabled = n === 0; next.disabled = n === list.length - 1; tabs.querySelectorAll(".ib-tab").forEach((t, i) => t.setAttribute("aria-current", i === n)); }, { passive: true });
    prev.disabled = true; next.disabled = list.length < 2;
    root.addEventListener("keydown", (e) => {
      if (e.target.closest("textarea")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(at() + 1);
      if (e.key === "ArrowLeft") go(at() - 1);
    });

    document.body.append(root);
    document.documentElement.style.overflow = "hidden";
    root.tabIndex = -1; root.style.outline = "none";
    requestAnimationFrame(() => { root.classList.add("in"); root.focus({ preventScroll: true }); });
    if (picked) requestAnimationFrame(() => go(list.findIndex((i) => i.id === picked)));
  }

  window.IdeaBoard = { open, close };
})();
