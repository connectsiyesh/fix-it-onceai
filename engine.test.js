const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../lib/engine.js");

test("mask hides phone, Aadhaar-style ID and email", () => {
  const m = E.mask("Call 9876543210 or 1234 5678 9012 or a.b@x.in");
  assert.ok(!/9876543210|1234 5678 9012|a\.b@x\.in/.test(m));
  assert.match(m, /\[phone hidden\]/); assert.match(m, /\[ID hidden\]/); assert.match(m, /\[email hidden\]/);
});
test("esc neutralises HTML", () => {
  assert.equal(E.esc('<img src=x onerror="a()">'), "&lt;img src=x onerror=&quot;a()&quot;&gt;");
});
test("classify handles English, Hindi and unknown text", () => {
  assert.equal(E.classify("Transformer trips daily").c.id, "trf");
  assert.equal(E.classify("पानी नहीं आ रहा").c.id, "sup");
  assert.equal(E.classify("hello world"), null);
  assert.equal(E.classify(""), null);
});
test("buildData is deterministic and has 140 rows", () => {
  const a = E.buildData(), b = E.buildData();
  assert.equal(a.length, 140);
  assert.deepEqual(a.map((x) => x.t), b.map((x) => x.t));
});
test("stats totals are consistent", () => {
  const S = E.stats(E.buildData());
  assert.equal(S.RP + S.U, S.T);
  assert.equal(S.weekly.reduce((a, b) => a + b, 0), S.T);
  assert.equal(S.dist.reduce((a, b) => a + b.n, 0), S.T);
  assert.ok(S.cs.every((x, i, a) => !i || a[i - 1].rp >= x.rp), "causes sorted by repeats");
});
test("trend alert fires for a rising cause", () => {
  const S = E.stats(E.buildData());
  assert.ok(S.alerts.some((x) => x.c.id === "trf"));
});
test("nearDup finds a close match and ignores empty input", () => {
  const rows = E.buildData();
  const r = E.nearDup(rows[0].t, rows);
  assert.ok(r.count >= 1 && r.best.score === 1);
  assert.deepEqual(E.nearDup("", rows), { count: 0, best: null });
});
test("F1 is a real number between 0 and 1 and reasonably high", () => {
  const f = E.f1();
  assert.ok(f > 0.7 && f <= 1, `f1=${f}`);
});
test("validAI rejects junk and clamps severity", () => {
  assert.equal(E.validAI(null), null);
  assert.equal(E.validAI({ root_cause: "x" }), null);
  assert.equal(E.validAI({ root_cause: "a", preventive_action: "b", severity: "<script>" }).severity, "medium");
});
