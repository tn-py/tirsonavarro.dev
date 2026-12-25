import { json, type ActionFunctionArgs } from "@remix-run/node";
import { contactConfig, handleContact } from "~/lib/contact";

// Other sites whose contact form may send through this one.
const ALLOWED_ORIGINS = new Set(["https://main-dev-store-opymedr9.myshopify.com"]);

export const loader = () => json({ ok: false }, { status: 405, headers: { Allow: "POST" } });

export const action = async ({ request }: ActionFunctionArgs) => {
  const origin = request.headers.get("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(origin)) return json({ ok: false }, { status: 403, headers: { Vary: "Origin" } });
  const headers = { "Access-Control-Allow-Origin": origin, Vary: "Origin", "Cache-Control": "no-store" };
  if (request.method !== "POST") return json({ ok: false }, { status: 405, headers: { ...headers, Allow: "POST" } });

  const result = await handleContact(await request.formData(), contactConfig());
  return json(result, { status: result.ok ? 200 : result.errors.form ? 503 : 400, headers });
};
