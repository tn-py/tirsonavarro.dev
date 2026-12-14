// Run after `npm run build`: node --test tests/portfolio-routes.test.mjs
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { createRequestHandler } from "@remix-run/node";
import * as build from "../build/server/index.js";

const handle = createRequestHandler(build, "production");
const calendarUrl = "https://cal.com/tirso-navarro/15min-meeting";

async function page(path) {
  const response = await handle(new Request(`http://localhost${path}`));
  assert.equal(response.status, 200, path);
  return (await response.text()).split("<script")[0];
}

const slugs = readdirSync(new URL("../content/projects/", import.meta.url))
  .filter((name) => name.endsWith(".mdx"))
  .map((name) => name.slice(0, -4));

for (const slug of slugs) {
  test(`${slug}: offers a project action and a quiet route to contact`, async () => {
    const html = await page(`/projects/${slug}`);
    assert.doesNotMatch(html, /Ready to scale your store\?|Schedule a Call|cal\.com/);
    const footer = html.match(/<footer\b[^>]*>.*?<\/footer>/s)?.[0];
    assert.match(footer ?? "", /href="\/#contact"[^>]*>Contact<\/a>/);
    if (slug === "expo-shopify-storefront") {
      assert.ok(html.includes('href="https://github.com/tn-py/expo-shopify-storefront"'));
    } else if (slug === "agent-poker") {
      assert.ok(html.includes('href="https://agent-poker-aiis.vercel.app"'));
    } else {
      const nextSlug = footer.match(/href="\/projects\/([a-z\d-]+)"[^>]*>Next project/i)?.[1];
      assert.ok(slugs.includes(nextSlug) && slug !== nextSlug, "Next project links to another project");
    }
  });
}

test("next project follows the carousel order and wraps at the end", async () => {
  const home = await page("/");
  const lineup = [...new Set([...home.matchAll(/href="\/projects\/([a-z\d-]+)"/g)].map((match) => match[1]))];
  assert.deepEqual([...lineup].sort(), [...slugs].sort());
  for (const [index, slug] of lineup.entries()) {
    const html = await page(`/projects/${slug}`);
    const next = html.match(/href="\/projects\/([a-z\d-]+)"[^>]*>Next project/i)?.[1];
    if (slug !== "agent-poker" && slug !== "expo-shopify-storefront") {
      assert.equal(next, lineup[(index + 1) % lineup.length], slug);
    }
  }
});

test("home leads with projects and keeps booking in the contact section", async () => {
  const html = await page("/");
  const hero = html.match(/<header\b[^>]*>.*?<\/header>/s)?.[0] ?? "";
  assert.match(hero, /href="#projects"[^>]*>View projects/);
  assert.match(hero, /href="#contact"[^>]*>Ask me a question/);
  assert.ok(hero.indexOf('href="#projects"') < hero.indexOf('href="#contact"'));
  assert.match(html, /id="projects"[\s\S]*<h2 id="how-i-help-heading"/);
  const contact = html.match(/<section id="contact".*?<\/section>/s)?.[0] ?? "";
  assert.ok(contact.includes(`href="${calendarUrl}"`));
  assert.equal(html.split(calendarUrl).length - 1, 1);
  assert.equal((html.match(/>Ask me a question/g) ?? []).length, 1, "no duplicate floating contact prompt");
});

test("UHS case study describes Tirso's own work", async () => {
  const html = await page("/projects/uhs-mobile-ecosystem");
  assert.match(html, /<h2>My role<\/h2>[\s\S]*I tune on-site search/);
});
