(() => {
  "use strict";
  const E = window.FIO, $ = (id) => document.getElementById(id), esc = E.esc;
  document.documentElement.classList.add("js");
  const rows = E.buildData(), S = E.stats(rows), F1 = E.f1();
  const COL = ["#1f4fd8", "#c2570c", "#138808", "#d12f2f", "#7c3aed", "#0891b2"];
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bar = (w, c, l) => `<div class="bar" role="img" aria-label="${esc(l)}"><i data-w="${w}" style="background:${c}"></i></div>`;
  const num = (v, l) => `<div class="card"><span class="sr">${v} ${l}</span><b class="cu" data-n="${v}" aria-hidden="true">${v}</b><span aria-hidden="true">${l}</span></div>`;
  const tbl = (h, b) => `<table><thead><tr>${h.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${b.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

  $("hs").innerHTML = [[S.T, "complaints received"], [S.RP, "were repeats"], [S.U, "unique problems"], [3, "priority fixes"]].map(([v, l]) => num(v, l)).join("");
  const F = [["Complaints received", S.T, "#1f4fd8"], ["Repeats of earlier complaints", S.RP, "#d12f2f"], ["Unique problems after filtering", S.U, "#c2570c"], ["Root causes found", S.cs.length, "#138808"], ["Priority fixes for officers", 3, "#7c3aed"]];
  $("fn").innerHTML = F.map(([l, v, c]) => `<div class="fr"><div class="lb"><span>${l}</span><b>${v}</b></div>${bar(100 * v / S.T, c, l + ": " + v)}</div>`).join("") + `<div class="ex"><b>Example:</b> 8 people complained about one transformer. Officers used to read 8 tickets. Now they see 1 problem and 1 fix.</div>`;

  // Root-cause cards with officer decision (feedback loop + intervention tracking)
  const STATES = ["Suggested", "Accepted", "In progress", "Done", "Not right"], st = {};
  S.cs.forEach((x) => { st[x.c.id] = "Suggested"; });
  $("al").innerHTML = S.alerts.map((x) => `<p class="alert"><b>Trend alert:</b> ${x.c.n} (${x.top}): ${x.late} complaints in weeks 7–8 versus ${x.mid} in weeks 5–6.</p>`).join("") || '<p class="tag">No rising problems right now.</p>';
  $("cc").innerHTML = S.cs.map((x, i) => {
    const p = Math.round(100 * x.rp / x.n);
    return `<article class="card ${x.spike ? "hot" : ""}"><h4>${x.c.n}</h4><p class="tag">${x.c.d} › ${x.c.cat} · ${x.rp} of ${x.n} complaints are repeats (${p}%), most in ${x.top}</p>${bar(p, COL[i % 6], x.c.n + " repeat share " + p + "%")}<p class="tag">Reopened after closure: ${x.reopen}% · Past service standard: ${x.sla}%</p>${x.spike ? '<p class="al">▲ Rising fast in the last 2 weeks</p>' : ""}<p class="ex"><b>Preventive fix:</b> ${x.c.a}</p><p class="tag">Why flagged: words like “${x.c.k.slice(0, 2).join("”, “")}” keep appearing in the same area.</p><label>Officer decision <select data-s="${x.c.id}">${STATES.map((s) => `<option>${s}</option>`).join("")}</select></label></article>`;
  }).join("");

  // Schematic geospatial view
  const POS = { Gwalior: [189, 44], Rewa: [328, 138], Bhopal: [153, 204], Indore: [86, 236], Jabalpur: [265, 209] }, mxd = Math.max(...S.dist.map((x) => x.rp));
  $("mp").innerHTML = `<svg class="map" viewBox="0 0 400 300" width="100%" role="img" aria-label="Schematic map of repeat complaints by district: ${S.dist.map((x) => x.d + " " + x.rp).join(", ")}">${S.dist.map((x) => { const [p, q] = POS[x.d], r = 12 + 24 * x.rp / mxd; return `<circle cx="${p}" cy="${q}" r="${r}" fill="#d12f2f" fill-opacity=".8"><title>${x.d}: ${x.rp} repeat complaints</title></circle><text x="${p}" y="${q + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${x.rp}</text><text x="${p}" y="${q + r + 16}" text-anchor="middle" font-size="13" fill="currentColor">${x.d}</text>`; }).join("")}</svg><p class="tag">Schematic map, not to scale. Bigger circle means more repeat complaints.</p>`;
  const w = S.weekly, mw = Math.max(...w);
  $("tr").innerHTML = `<svg viewBox="0 0 520 150" width="100%" style="min-width:340px" role="img" aria-label="Complaints per week: ${w.join(", ")}"><polyline points="${w.map((v, i) => `${30 + i * 60},${115 - v / mw * 90}`).join(" ")}" fill="none" stroke="#1f4fd8" stroke-width="3"/>${w.map((v, i) => `<circle cx="${30 + i * 60}" cy="${115 - v / mw * 90}" r="5" fill="#c2570c"/><text x="${30 + i * 60}" y="${103 - v / mw * 90}" text-anchor="middle" font-size="12" fill="currentColor">${v}</text><text x="${30 + i * 60}" y="140" text-anchor="middle" font-size="12" fill="currentColor">Wk ${i + 1}</text>`).join("")}</svg>`;
  $("tb").innerHTML = tbl(["Root cause", "Department", "Complaints", "Repeats"], S.cs.map((x) => [x.c.n, x.c.d, x.n, x.rp])) + tbl(["District", "Complaints", "Repeats"], S.dist.map((x) => [x.d, x.n, x.rp])) + tbl(["Week", "Complaints"], w.map((v, i) => ["Week " + (i + 1), v]));

  // Success measures from the brief
  function score() {
    const v = Object.values(st), rev = v.filter((s) => s !== "Suggested"), ok = v.filter((s) => ["Accepted", "In progress", "Done"].includes(s)), done = v.filter((s) => s === "Done").length;
    const fl = S.cs.map((x) => x.flag).filter(Boolean), avg = fl.length ? "Week " + (fl.reduce((a, b) => a + b, 0) / fl.length).toFixed(1) : "–";
    $("sc").innerHTML = [[Math.round(100 * F1) + "%", "Classification F1", "measured on " + E.TEST.length + " held-out sample complaints"], [rev.length ? Math.round(100 * ok.length / rev.length) + "%" : "–", "Root-cause review acceptance", "share of reviewed fixes officers accepted"], [Math.round(100 * S.RP / S.T) + "%", "Repeat complaint rate", "baseline to reduce in a pilot"], [avg, "Time to flag an emerging issue", "average, out of 8 weeks"], [ok.length ? Math.round(100 * done / ok.length) + "%" : "–", "Action closure rate", "accepted fixes marked done"]].map(([a, b, c]) => `<div class="card"><b class="bigv">${a}</b><span>${b}</span><br><span class="tag">${c}</span></div>`).join("");
  }
  score();
  document.addEventListener("change", (e) => { const id = e.target.dataset && e.target.dataset.s; if (id) { st[id] = e.target.value; score(); } });

  // Analyser
  const EX = ["Our area’s transformer trips every evening and voltage is very low. Call 9876543210", "हमारे मोहल्ले में 3 दिन से पानी नहीं आ रहा, सप्लाई बंद है", "Big pothole on the main road. It was repaired last month and broke again", "राशन दुकान आज भी बंद है, और पिछली बार कम राशन मिला"];
  $("exs").innerHTML = EX.map((t, i) => `<button class="exb" type="button" data-i="${i}">${esc(t.replace(/\d{10}/, ""))}</button>`).join("");
  const cache = new Map(), audit = [];
  let ac = null;
  async function ask(red) {
    if (cache.has(red)) return cache.get(red);
    if (ac) ac.abort();
    ac = new AbortController();
    const to = setTimeout(() => ac.abort(), 7000);
    try {
      const rs = await fetch("/api/analyse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: red }), signal: ac.signal });
      const j = rs.ok ? E.validAI(await rs.json()) : null;
      cache.set(red, j);
      return j;
    } catch (e) { return null; } finally { clearTimeout(to); }
  }
  const renderAudit = () => { $("au").innerHTML = audit.length ? tbl(["Time", "Masked input", "Result", "Source", "Officer feedback"], audit.slice(-5).reverse().map((a) => [a.t, a.i, a.r, a.s, a.f])) : '<p class="tag">No analyses yet.</p>'; };
  async function run() {
    const t = $("inp").value.trim(), out = $("res");
    if (!t) { out.innerHTML = '<p class="res">Please type a complaint or tap an example.</p>'; return; }
    out.innerHTML = '<p class="res">Analysing…</p>';
    const red = E.mask(t), loc = E.classify(red), ai = await ask(red), dp = E.nearDup(red, rows);
    const time = new Date().toLocaleTimeString();
    if (!loc && !ai) { audit.push({ t: time, i: red, r: "No match, sent to officer", s: "Built-in engine", f: "–" }); renderAudit(); out.innerHTML = `<div class="res"><p>We could not match this to a known cause, so an officer will review it.</p><p class="tag">${esc(red)}</p></div>`; return; }
    const cause = ai ? ai.root_cause : loc.c.n, dept = ai ? ai.department : loc.c.d, fix = ai ? ai.preventive_action : loc.c.a, src = ai ? "Gemini AI" : "Built-in engine";
    const path = loc ? `${loc.c.d} › ${loc.c.cat} › ${loc.c.n}` : `${dept} › ${cause}`;
    const why = ai ? ai.summary_english + (ai.summary_hindi ? " | " + ai.summary_hindi : "") : "Words found: " + loc.hits.join(", ");
    const hist = loc ? (m => `${m.length} similar complaints on record, ${m.filter((x) => x.rep).length} of them repeats.`)(rows.filter((x) => x.c === loc.c)) : "No local history for this category.";
    const dup = dp.count ? `${dp.count} near-duplicates on record (best match ${Math.round(100 * dp.best.score)}% in ${dp.best.d}).` : "No near-duplicates on record.";
    audit.push({ t: time, i: red, r: cause, s: src, f: "–" });
    const idx = audit.length - 1;
    out.innerHTML = `<div class="res"><div class="r"><small>Step 2 · Private data hidden</small>${esc(red)}</div><div class="r"><small>Category path</small>${esc(path)}</div><div class="r"><small>The real cause${loc ? " · confidence " + Math.round(100 * loc.conf) + "%" : ""}</small><b>${esc(cause)}</b></div><div class="r"><small>Step 3 · How to fix it once</small>${esc(fix)}</div><div class="r"><small>History</small>${esc(hist)} ${esc(dup)}</div><div class="r"><small>How we know</small>${esc(why)}<br>Analysed by: ${src}</div><div class="r"><small>Was this helpful?</small><button class="sm" type="button" data-f="Helpful" data-x="${idx}">Helpful</button> <button class="sm" type="button" data-f="Not right" data-x="${idx}">Not right</button></div></div>`;
    renderAudit();
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-i]");
    if (b) { $("inp").value = EX[b.dataset.i]; run(); return; }
    const f = e.target.closest && e.target.closest("[data-f]");
    if (f) { audit[+f.dataset.x].f = f.dataset.f; renderAudit(); f.parentNode.innerHTML = "Thanks, feedback saved to the audit log."; }
  });
  $("go").onclick = run;
  renderAudit();

  // Voice input only after explicit consent
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { $("mic").hidden = true; $("consent").closest("label").hidden = true; }
  else {
    $("consent").onchange = () => { $("mic").disabled = !$("consent").checked; };
    $("mic").onclick = () => { const r = new SR(); r.lang = "hi-IN"; r.onresult = (e) => { $("inp").value = e.results[0][0].transcript; }; r.start(); };
  }

  // Reveal + count-up (skipped for reduced motion)
  const cu = (el) => { if (reduce) return; const n = +el.dataset.n, t0 = performance.now(); const f = (t) => { const p = Math.min(1, (t - t0) / 1000); el.textContent = Math.round(n * p); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  const show = (el) => { el.classList.add("in"); el.querySelectorAll(".cu").forEach(cu); el.querySelectorAll("i[data-w]").forEach((i) => { i.style.width = i.dataset.w + "%"; }); };
  if ("IntersectionObserver" in window) { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { threshold: 0.1 }); document.querySelectorAll(".rv").forEach((x) => io.observe(x)); }
  else document.querySelectorAll(".rv").forEach(show);
})();
