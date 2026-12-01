const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/analyse.js");
const mk = () => ({ h: {}, code: 0, body: null, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const call = async (req) => { const r = mk(); await handler(req, r); return r; };
const good = { department: "Electricity", root_cause: "Overloaded transformer", summary_english: "s", summary_hindi: "h", preventive_action: "Upgrade it", severity: "high" };

test("rejects non-POST", async () => { assert.equal((await call({ method: "GET", headers: {} })).code, 405); });
test("rejects empty text", async () => { assert.equal((await call({ method: "POST", headers: { "x-forwarded-for": "9.0.0.1" }, body: { text: "  " } })).code, 400); });
test("falls back without API key", async () => {
  delete process.env.GEMINI_API_KEY;
  const r = await call({ method: "POST", headers: { "x-forwarded-for": "9.0.0.2" }, body: { text: "hello" } });
  assert.deepEqual(r.body, { fallback: true });
});
test("masks private data, keeps key out of URL, validates output", async () => {
  process.env.GEMINI_API_KEY = "secret-key";
  let seen;
  global.fetch = async (url, opt) => { seen = { url, opt }; return { json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ ...good, severity: "<b>" }) }] } }] }) }; };
  const r = await call({ method: "POST", headers: { "x-forwarded-for": "9.0.0.3" }, body: { text: "Transformer down, call 9876543210" } });
  assert.equal(r.code, 200); assert.equal(r.body.root_cause, "Overloaded transformer"); assert.equal(r.body.severity, "medium");
  assert.ok(!seen.opt.body.includes("9876543210")); assert.ok(!seen.url.includes("secret-key")); assert.equal(seen.opt.headers["x-goog-api-key"], "secret-key");
  assert.equal(r.h["Cache-Control"], "no-store");
});
test("falls back when the model call fails", async () => {
  process.env.GEMINI_API_KEY = "k"; global.fetch = async () => { throw new Error("down"); };
  assert.deepEqual((await call({ method: "POST", headers: { "x-forwarded-for": "9.0.0.4" }, body: { text: "x" } })).body, { fallback: true });
});
test("rate limits after 20 requests a minute", async () => {
  delete process.env.GEMINI_API_KEY; let last;
  for (let i = 0; i < 21; i++) last = await call({ method: "POST", headers: { "x-forwarded-for": "9.0.0.5" }, body: { text: "x" } });
  assert.equal(last.code, 429);
});
