/* Fix It Once: pure logic, shared by the browser (window.FIO) and Node tests. No DOM, no network. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FIO = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const D = ["Bhopal", "Indore", "Gwalior", "Jabalpur", "Rewa"];
  const C = [
    { id: "pipe", n: "Old water pipe keeps leaking", d: "Water", cat: "Pipeline", k: ["leak", "pipeline", "पाइप", "लीक"], h: 4, s: "Pipeline leak near main road, water wasted", a: "Replace the old pipe in the worst area and close the complaint only after a field photo." },
    { id: "sup", n: "Water supply timing is unreliable", d: "Water", cat: "Supply", k: ["no water", "supply", "tanker", "पानी नहीं", "सप्लाई"], h: 1, s: "No water supply for three days, tanker not sent", a: "Publish a fixed supply timetable and a duty roster for valve operators." },
    { id: "trf", n: "Transformer is overloaded", d: "Electricity", cat: "Transformer", k: ["transformer", "voltage", "ट्रांसफार्मर", "बिजली गुल"], h: 0, s: "Transformer trips every evening, voltage is low", a: "Increase transformer capacity and add a load monitor." },
    { id: "pot", n: "Roads break again after weak repair", d: "Roads", cat: "Road repair", k: ["pothole", "गड्ढा", "सड़क", "road"], h: 2, s: "Big pothole on road, repair washed away", a: "Hold contractor payment until a 6-month quality check is passed." },
    { id: "pds", n: "Ration shop closed or gives less", d: "Food and PDS", cat: "Distribution", k: ["ration", "राशन", "dealer", "दुकान"], h: 3, s: "Ration shop closed on distribution day, less ration given", a: "Do surprise weight checks on shops with repeat complaints." },
    { id: "med", n: "Medicines run out at health centres", d: "Health", cat: "Stock", k: ["medicine", "दवा", "doctor", "डॉक्टर"], h: 1, s: "Medicine not available at health centre, doctor absent", a: "Reorder medicines automatically when stock is low." }
  ];
  // Held-out labelled sample used to compute a real (not assumed) classification F1.
  const TEST = [
    ["Pipeline leak near the main road", "pipe"], ["पाइपलाइन लीक हो रही है", "pipe"], ["Water leaking from broken pipe", "pipe"],
    ["No water supply for three days", "sup"], ["पानी नहीं आ रहा, सप्लाई बंद", "sup"], ["Tanker never came, timing irregular", "sup"],
    ["Transformer trips every evening", "trf"], ["ट्रांसफार्मर खराब है", "trf"], ["Voltage is very low at night", "trf"], ["बिजली गुल रहती है", "trf"],
    ["Big pothole on the road", "pot"], ["सड़क पर गड्ढा है", "pot"], ["Road broke again after repair", "pot"],
    ["Ration shop closed today", "pds"], ["राशन कम मिला", "pds"], ["Dealer gives less and behaves badly", "pds"],
    ["Medicine not available at centre", "med"], ["दवा नहीं मिल रही", "med"], ["Doctor is absent", "med"],
    ["The hand pump near my house is broken", "sup"]
  ];
  const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const mask = (t) => String(t)
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[ID hidden]")
    .replace(/\b[6-9]\d{9}\b/g, "[phone hidden]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email hidden]");
  /** Keyword taxonomy match. Returns {c, hits, conf} or null. */
  function classify(text) {
    const lo = String(text).toLowerCase();
    const b = C.map((c) => ({ c, hits: c.k.filter((k) => lo.includes(k.toLowerCase())) })).sort((x, y) => y.hits.length - x.hits.length)[0];
    return b.hits.length ? { c: b.c, hits: b.hits, conf: Math.min(0.95, 0.5 + 0.15 * b.hits.length) } : null;
  }
  const tok = (t) => new Set(String(t).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []);
  /** Near-duplicate search (Jaccard on words). Returns {count, best}. */
  function nearDup(text, rows, th = 0.5) {
    const a = tok(text);
    let count = 0, best = null;
    if (!a.size) return { count, best };
    rows.forEach((r) => {
      const b = tok(r.t);
      let i = 0;
      a.forEach((x) => { if (b.has(x)) i++; });
      const u = a.size + b.size - i, score = u ? i / u : 0;
      if (score >= th) count++;
      if (score > 0 && (!best || score > best.score)) best = { t: r.t, d: r.d, score };
    });
    return { count, best };
  }
  /** Deterministic synthetic de-identified complaints. */
  function buildData(seed = 11) {
    let s = seed;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647, rows = [];
    for (let i = 0; i < 140; i++) {
      const c = C[Math.floor(r() * 6)], d = r() < 0.55 ? D[c.h] : D[Math.floor(r() * 5)];
      const w = c.id === "trf" && r() < 0.6 ? 7 + Math.floor(r() * 2) : 1 + Math.floor(r() * 8), ward = 1 + Math.floor(r() * 3);
      rows.push({ c, d, w, ward, rep: false, reopen: r() < 0.2, sla: r() < 0.25, t: `${c.s} ${d} ward ${ward}` });
    }
    rows.sort((a, b) => a.w - b.w);
    const seen = {};
    rows.forEach((x) => { const k = x.c.id + x.d + x.ward; if (seen[k]) x.rep = true; seen[k] = 1; });
    return rows;
  }
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  /** Aggregates for the officer console. */
  function stats(rows) {
    const cs = C.map((c) => {
      const m = rows.filter((x) => x.c === c), dc = {};
      m.forEach((x) => { dc[x.d] = (dc[x.d] || 0) + 1; });
      const late = m.filter((x) => x.w >= 7).length, mid = m.filter((x) => x.w >= 5 && x.w <= 6).length;
      let cum = 0, flag = null;
      for (let w = 1; w <= 8 && flag === null; w++) { cum += m.filter((x) => x.w === w && x.rep).length; if (cum >= 3) flag = w; }
      return { c, n: m.length, rp: m.filter((x) => x.rep).length, reopen: pct(m.filter((x) => x.reopen).length, m.length), sla: pct(m.filter((x) => x.sla).length, m.length), top: (Object.entries(dc).sort((a, b) => b[1] - a[1])[0] || ["-"])[0], late, mid, spike: late >= Math.max(4, mid * 2), flag };
    }).sort((a, b) => b.rp - a.rp);
    const RP = rows.filter((x) => x.rep).length;
    return { T: rows.length, RP, U: rows.length - RP, cs, alerts: cs.filter((x) => x.spike),
      dist: D.map((d) => ({ d, n: rows.filter((x) => x.d === d).length, rp: rows.filter((x) => x.d === d && x.rep).length })),
      weekly: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => rows.filter((x) => x.w === k).length) };
  }
  /** Macro F1 of classify() on labelled cases; unmatched counts as a miss. */
  function f1(cases = TEST) {
    let sum = 0;
    C.forEach(({ id }) => {
      let tp = 0, fp = 0, fn = 0;
      cases.forEach(([t, y]) => { const p = (classify(t) || { c: { id: "none" } }).c.id; if (p === id && y === id) tp++; else if (p === id) fp++; else if (y === id) fn++; });
      const pr = tp + fp ? tp / (tp + fp) : 0, rc = tp + fn ? tp / (tp + fn) : 0;
      sum += pr + rc ? (2 * pr * rc) / (pr + rc) : 0;
    });
    return sum / C.length;
  }
  /** Validates and normalises model output; returns null if unusable. */
  function validAI(j) {
    if (!j || typeof j !== "object") return null;
    const s = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
    const o = { department: s(j.department, 60), root_cause: s(j.root_cause, 160), summary_english: s(j.summary_english, 300), summary_hindi: s(j.summary_hindi, 300), preventive_action: s(j.preventive_action, 300), severity: ["low", "medium", "high"].includes(j.severity) ? j.severity : "medium" };
    return o.root_cause && o.preventive_action ? o : null;
  }
  return { D, C, TEST, esc, mask, classify, nearDup, buildData, stats, f1, validAI };
});
