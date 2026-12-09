// Server-only helpers. The API key never reaches the browser.
export const MODEL = process.env.NOVA_MODEL || "claude-sonnet-5-5";

// Chat can use Ollama (cloud key, or a local Ollama server) or Anthropic. Computer use needs Anthropic.
export function chatProvider(): { name: "ollama" | "anthropic"; model: string } | null {
  const wanted = process.env.NOVA_PROVIDER;
  const ollama = Boolean(process.env.OLLAMA_API_KEY || process.env.OLLAMA_HOST);
  const anthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  if ((wanted === "ollama" || !wanted || !anthropic) && ollama) return { name: "ollama", model: process.env.OLLAMA_MODEL || "gpt-oss:120b" };
  if (anthropic) return { name: "anthropic", model: MODEL };
  return null;
}

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function fail(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/**
 * These routes spend your API credit and can control your PC, so they only answer
 * the NOVA page running on this machine. Checking Host blocks DNS rebinding, and
 * the custom header plus Origin check blocks other websites open in your browser.
 */
export function guard(request: Request): Response | null {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const local = LOCAL_HOST.test(host);
  const sameOrigin = !origin || origin === `http://${host}` || origin === `https://${host}`;
  if (!local || !sameOrigin || (site && site !== "same-origin") || request.headers.get("x-nova") !== "1") {
    return fail("NOVA only accepts requests from its own page on this computer.", 403);
  }
  return null;
}

export function computerStatus(): { enabled: boolean; reason: string } {
  if (process.env.NOVA_COMPUTER_USE !== "1") return { enabled: false, reason: "Turned off. Set NOVA_COMPUTER_USE=1 in .env.local and restart NOVA." };
  if (process.platform !== "win32" && !process.env.NOVA_POWERSHELL) return { enabled: false, reason: "Computer access only works when NOVA runs on Windows." };
  return { enabled: true, reason: "" };
}

export async function callModel(body: Record<string, unknown>, signal?: AbortSignal) {
  const base = process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com";
  return fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model: MODEL, ...body }),
    signal,
  });
}

export async function modelError(response: Response) {
  const data = await response.json().catch(() => null);
  return fail(data?.error?.message ?? `The AI service returned error ${response.status}.`, 502);
}
