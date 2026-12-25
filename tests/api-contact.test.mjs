// Run after `npm run build`: node --test tests/api-contact.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { createRequestHandler } from "@remix-run/node";
import * as build from "../build/server/index.js";

const handle = createRequestHandler(build, "production");
const STORE = "https://main-dev-store-opymedr9.myshopify.com";
const valid = { name: "Ana", email: "ana@example.com", message: "How do I update 8,000 prices?" };

function send(fields, origin = STORE) {
  const headers = origin ? { Origin: origin } : {};
  return handle(new Request("http://localhost/api/contact", { method: "POST", headers, body: new URLSearchParams(fields) }));
}

// Replaces the email provider so no test can send a real message.
async function withMail(run) {
  const sent = [];
  const realFetch = globalThis.fetch;
  const env = { ...process.env };
  process.env.RESEND_API_KEY = "test";
  process.env.CONTACT_TO_EMAIL = "owner@example.com";
  globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response("{}", { status: 200 });
  };
  try {
    await run(sent);
  } finally {
    globalThis.fetch = realFetch;
    process.env = env;
  }
}

test("sends one email for a valid message from the store", () =>
  withMail(async (sent) => {
    const response = await send({ ...valid, started_at: String(Date.now() - 10_000) });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), STORE);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].body.reply_to, valid.email);
    assert.ok(sent[0].body.text.includes(valid.message));
  }));

test("refuses other origins and sends nothing", () =>
  withMail(async (sent) => {
    for (const origin of ["https://example.com", "null", ""]) {
      const response = await send(valid, origin);
      assert.equal(response.status, 403, origin);
      assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
    }
    assert.equal(sent.length, 0);
  }));

test("returns field errors the store can show", () =>
  withMail(async (sent) => {
    const response = await send({ name: "", email: "nope", message: "hi" });
    assert.equal(response.status, 400);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), STORE);
    assert.deepEqual(Object.keys((await response.json()).errors).sort(), ["email", "message", "name"]);
    assert.equal(sent.length, 0);
  }));

test("drops likely bots without sending", () =>
  withMail(async (sent) => {
    assert.equal((await send({ ...valid, company_website: "x" })).status, 200);
    assert.equal((await send({ ...valid, started_at: String(Date.now()) })).status, 200);
    assert.equal(sent.length, 0);
  }));

test("only answers POST", async () => {
  assert.equal((await handle(new Request("http://localhost/api/contact"))).status, 405);
});
