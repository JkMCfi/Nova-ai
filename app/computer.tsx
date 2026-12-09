"use client";

import { FormEvent, useRef, useState } from "react";
import { Check, Monitor, MousePointerClick, ShieldCheck, Square } from "lucide-react";

type Block = { type: string; id?: string; name?: string; toolset_name?: string; text?: string; input?: Record<string, any> };
type Pending = { block: Block; answer: (approved: boolean) => void };

const READ_ONLY = new Set(["screenshot", "zoom", "cursor_position", "wait"]);
const MAX_STEPS = 40;

function describe(name: string, input: Record<string, any> = {}) {
  const at = input.coordinate ? ` at ${input.coordinate.join(", ")}` : "";
  const held = input.text ? ` holding ${input.text}` : "";
  if (name === "type") return `Type: “${input.text}”`;
  if (name === "key") return `Press ${input.text}${input.repeat > 1 ? ` ${input.repeat} times` : ""}`;
  if (name === "hold_key") return `Hold ${input.text} for ${input.duration}s`;
  if (name === "scroll") return `Scroll ${input.scroll_direction}${at}${held}`;
  if (name === "left_click_drag") return `Drag from ${input.start_coordinate?.join(", ")} to ${input.coordinate?.join(", ")}${held}`;
  if (name === "wait") return `Wait ${input.duration}s`;
  return `${name.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}${at}${held}`;
}

async function post(url: string, body: unknown, signal: AbortSignal) {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-nova": "1" }, body: JSON.stringify(body), signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

export function ComputerPage({ available, reason }: { available: boolean; reason: string }) {
  const [task, setTask] = useState("");
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<{ kind: "task" | "say" | "did" | "error"; text: string }[]>([]);
  const [screen, setScreen] = useState<{ image: string; width: number; height: number } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const abort = useRef<AbortController | null>(null);
  const add = (kind: "task" | "say" | "did" | "error", text: string) => setLog((items) => [...items, { kind, text }]);

  function ask(block: Block, signal: AbortSignal) {
    return new Promise<boolean>((resolve) => {
      const answer = (approved: boolean) => { setPending(null); resolve(approved); };
      signal.addEventListener("abort", () => answer(false), { once: true });
      setPending({ block, answer });
    });
  }

  function stop() {
    abort.current?.abort();
  }

  async function run(event: FormEvent) {
    event.preventDefault();
    const goal = task.trim();
    if (!goal || running) return;
    const controller = new AbortController();
    abort.current = controller;
    setRunning(true);
    setLog([{ kind: "task", text: goal }]);
    setScreen(null);
    const messages: unknown[] = [{ role: "user", content: goal }];
    let focus = 0;
    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        const reply = await post("/api/computer/step", { messages }, controller.signal);
        const content: Block[] = reply.content ?? [];
        messages.push({ role: "assistant", content });
        content.filter((block) => block.type === "text" && block.text).forEach((block) => add("say", block.text!));
        const calls = content.filter((block) => block.type === "tool_use");
        if (!calls.length) {
          if (reply.stopReason === "refusal") add("error", "The model declined this task.");
          if (reply.stopReason === "max_tokens") add("error", "The reply was cut off. Try a smaller task.");
          return;
        }
        const results: unknown[] = [];
        let failed = false;
        for (const block of calls) {
          const base = { type: "tool_result", tool_use_id: block.id, ...(block.toolset_name && { toolset_name: block.toolset_name }) };
          if (failed) {
            results.push({ ...base, is_error: true, content: "Not executed: an earlier computer action in this turn failed." });
            continue;
          }
          const name = block.name ?? "";
          if (!READ_ONLY.has(name) && !(await ask(block, controller.signal))) {
            add("did", "Stopped. That action was not run.");
            return;
          }
          if (controller.signal.aborted) return;
          const outcome = await post("/api/computer/act", { action: name, input: block.input, window: focus }, controller.signal);
          if (!outcome.ok) {
            failed = true;
            add("error", outcome.error);
            results.push({ ...base, is_error: true, content: String(outcome.error) });
            continue;
          }
          add("did", describe(name, block.input));
          if (outcome.window) focus = outcome.window;
          if (outcome.image && name !== "zoom") setScreen(outcome);
          const picture = { type: "image", source: { type: "base64", media_type: "image/jpeg", data: outcome.image } };
          results.push({ ...base, content: name === "screenshot" || name === "zoom" ? [picture] : [{ type: "text", text: outcome.text || "OK" }] });
        }
        messages.push({ role: "user", content: results });
      }
      add("error", `Stopped after ${MAX_STEPS} steps.`);
    } catch (error) {
      add(controller.signal.aborted ? "did" : "error", controller.signal.aborted ? "Stopped." : error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setPending(null);
      setRunning(false);
    }
  }

  const point: number[] | undefined = pending?.block.input?.coordinate;

  return (
    <div className="studio-page">
      <header className="studio-head"><div className="feature-mark"><Monitor size={21} /></div><div className="page-eyebrow">COMPUTER ACCESS</div><h1>Your PC, <span>with your say-so.</span></h1><p>Describe a task. NOVA looks at your main screen and proposes one step at a time. Nothing is clicked or typed until you approve it.</p></header>

      {!available && <div className="studio-card"><strong>Not available right now</strong><p className="computer-note">{reason}</p></div>}

      <form className="studio-card" onSubmit={run}>
        <label htmlFor="computer-task">Task</label>
        <textarea id="computer-task" rows={2} value={task} onChange={(event) => setTask(event.target.value)} placeholder="Open Notepad and write a shopping list" disabled={!available || running} />
        <p className="computer-note"><ShieldCheck size={13} /> Screenshots of your main screen are sent to the AI provider. Close anything private first.</p>
        <div className="computer-actions">
          {running
            ? <button type="button" className="danger" onClick={stop}><Square size={13} /> Stop task</button>
            : <button type="submit" className="primary" disabled={!available || !task.trim()}><MousePointerClick size={14} /> Start task</button>}
        </div>
      </form>

      {pending && (
        <div className="studio-card approval" role="alertdialog" aria-label="Approve action">
          <small>NOVA wants to</small>
          <strong>{describe(pending.block.name ?? "", pending.block.input)}</strong>
          <div className="computer-actions">
            <button type="button" className="danger" onClick={() => { pending.answer(false); stop(); }}>Stop task</button>
            <button type="button" className="primary" onClick={() => pending.answer(true)}><Check size={14} /> Approve</button>
          </div>
        </div>
      )}

      {screen && (
        <div className="screen-view">
          <img src={`data:image/jpeg;base64,${screen.image}`} alt="Latest view of your screen" />
          {point && <i style={{ left: `${(point[0] / screen.width) * 100}%`, top: `${(point[1] / screen.height) * 100}%` }} />}
        </div>
      )}

      {log.length > 0 && <ol className="studio-card computer-log" aria-live="polite">{log.map((item, i) => <li key={i} className={`log-${item.kind}`}>{item.text}</li>)}</ol>}
    </div>
  );
}
