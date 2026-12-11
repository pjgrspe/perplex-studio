/* Scroll motion: tags what should move, then reveals it as it scrolls into view (motion.css). */
(() => {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const GROUPS = [
    [".work .piece", "m-print"],                     // home work grid: pieces come out like prints
    [".case .media .piece", "m-print"],              // gallery case studies
    [".more-work .piece", "m-print"],
    [".rate .rc", "m-rise"],                         // the three packages
    [".sheet .strip span, .sheet .month span, .sheet figure", "m-tile"], // contact sheets fill tile by tile
    [".run-steps li", "m-track"],                    // home: how a job runs
    ["#how .steps li", "m-track"],                   // booking page: the same five steps
    [".think > div, .deal .cols > div, .who > *", "m-rise"],
  ];
  // grids of work, contact-sheet tiles and the five steps reveal as a group when their container comes into view, so a
  // row never arrives piece by piece and the last step never waits behind a phone's toolbar; everything else on its own
  const GROUPED = new Set(["m-print", "m-tile", "m-track"]);
  const members = new Map(); // container -> its tagged children
  const seen = new IntersectionObserver((list) => {
    for (const e of list) {
      if (!e.isIntersecting) continue;
      for (const el of members.get(e.target) ?? [e.target]) el.classList.add("seen");
      seen.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.01 });
  const tagged = [];
  for (const [sel, cls] of GROUPS) {
    const els = [...document.querySelectorAll(sel)];
    const byParent = new Map();
    for (const el of els) {
      if (el.closest(".op, dialog")) continue;
      const k = el.parentElement, n = byParent.get(k) ?? 0;
      byParent.set(k, n + 1);
      el.classList.add(cls);
      el.style.setProperty("--i", Math.min(n, cls === "m-tile" ? 24 : 6));
      if (GROUPED.has(cls)) { if (!members.has(k)) { members.set(k, []); tagged.push(k); } members.get(k).push(el); }
      else tagged.push(el);
    }
  }
  // on the booking page the step rule is a 2px black line
  for (const li of document.querySelectorAll("#how .steps li")) li.style.cssText += "--rule:2px;--rule-top:-2px;--fill:#0b0b0b";
  document.documentElement.classList.add("mo");
  // anything already on screen when the page opens shows straight away, without waiting for a scroll
  requestAnimationFrame(() => { for (const el of tagged) seen.observe(el); });
})();
