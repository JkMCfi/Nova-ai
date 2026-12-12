import { callModel, chatProvider, fail, guard, modelError } from "../_lib/server";

export const dynamic = "force-dynamic";

const SYSTEM = "You are NOVA, a helpful assistant in a personal workspace. Be clear and concise. Put code in fenced code blocks.";

export async function POST(request: Request) {
  const blocked = guard(request);
  if (blocked) return blocked;
  const provider = chatProvider();
  if (!provider) return fail("No AI provider is configured.", 503);

  const body = await request.json().catch(() => null);
  const messages = Array.isArray(body?.messages)
    ? body.messages
        .filter((m: { role?: string; text?: unknown }) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
        .map((m: { role: string; text: string }) => ({ role: m.role, content: m.text }))
    : [];
  if (!messages.length || messages[messages.length - 1].role !== "user") return fail("Send a message first.");

  if (provider.name === "ollama") return ollamaChat(provider.model, messages, request.signal);

  const upstream = await callModel({ max_tokens: 16000, system: SYSTEM, messages, stream: true }, request.signal);
  if (!upstream.ok || !upstream.body) return modelError(upstream);

  // Turn the provider's event stream into plain text for the browser.
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  const stream = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) return controller.close();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        let event;
        try { event = JSON.parse(line.slice(5)); } catch { continue; }
        let text = "";
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") text = event.delta.text;
        if (event.type === "message_delta" && event.delta.stop_reason === "max_tokens") text = "\n\n[Reply cut off at the length limit.]";
        if (event.type === "message_delta" && event.delta.stop_reason === "refusal") text = "\n\n[The model declined to continue.]";
        if (event.type === "error") text = `\n\n[Error: ${event.error?.message ?? "the reply was interrupted"}]`;
        if (text) controller.enqueue(encoder.encode(text));
      }
    },
    cancel() {
      return reader.cancel();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}

// Ollama streams one JSON object per line.
async function ollamaChat(model: string, messages: { role: string; content: string }[], signal: AbortSignal) {
  const host = (process.env.OLLAMA_HOST || "https://ollama.com").replace(/\/$/, "");
  const upstream = await fetch(`${host}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(process.env.OLLAMA_API_KEY && { authorization: `Bearer ${process.env.OLLAMA_API_KEY}` }) },
    body: JSON.stringify({ model, stream: true, messages: [{ role: "system", content: SYSTEM }, ...messages] }),
    signal,
  }).catch(() => null);
  if (!upstream) return fail("Could not reach Ollama. Check OLLAMA_HOST or your connection.", 502);
  if (!upstream.ok || !upstream.body) {
    const data = await upstream.json().catch(() => null);
    return fail(typeof data?.error === "string" ? data.error : `Ollama returned error ${upstream.status}.`, 502);
  }
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  const stream = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) return controller.close();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        let part;
        try { part = JSON.parse(line); } catch { continue; }
        if (part.error) controller.enqueue(encoder.encode(`\n\n[Error: ${part.error}]`));
        else if (part.message?.content) controller.enqueue(encoder.encode(part.message.content));
      }
    },
    cancel() { return reader.cancel(); },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
