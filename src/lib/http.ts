import { LIMIT_PER_WINDOW, originAllowed, rateLimit } from "./guard.ts";

export function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

/** Origin check + rate limit shared by the API routes. Returns a response when the request must stop. */
export function gate(request: Request): { stop?: Response; headers: Record<string, string> } {
  if (!originAllowed(request.headers)) return { stop: json(403, { error: "forbidden" }), headers: {} };
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0]!.trim() || "anon";
  const quota = rateLimit(ip);
  const headers = { "RateLimit-Limit": String(LIMIT_PER_WINDOW), "RateLimit-Remaining": String(quota.remaining), "RateLimit-Reset": String(quota.resetSeconds) };
  if (quota.blocked) return { stop: json(200, { mode: "unavailable", reason: "rate_limit" }, headers), headers };
  return { headers };
}

export function groqKey(): string | undefined {
  return process.env.GROQ_API_KEY || undefined;
}
