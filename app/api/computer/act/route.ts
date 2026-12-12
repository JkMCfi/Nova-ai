import { spawn } from "child_process";
import path from "path";
import { computerStatus, fail, guard } from "../../_lib/server";

export const dynamic = "force-dynamic";

const ACTIONS = new Set([
  "screenshot", "zoom", "release", "left_click", "right_click", "middle_click", "double_click", "triple_click", "left_click_drag",
  "mouse_move", "left_mouse_down", "left_mouse_up", "cursor_position", "scroll", "type", "key", "hold_key", "wait",
]);

// The action travels as JSON on stdin, never as part of a command line.
function runDriver(payload: unknown, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const script = path.join(process.cwd(), "scripts", "computer.ps1");
    const child = spawn(process.env.NOVA_POWERSHELL || "powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script], { windowsHide: true });
    let output = "";
    let errors = "";
    const stop = () => child.kill();
    const timer = setTimeout(stop, 60000);
    // After Stop, let go of any keys or mouse buttons the killed action was holding.
    const stopAndRelease = () => { child.kill(); runDriver({ action: "release", input: {}, window: 0 }).catch(() => {}); };
    signal?.addEventListener("abort", stopAndRelease, { once: true });
    child.stdin.on("error", () => {});
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (errors += chunk));
    child.on("error", reject);
    child.on("close", () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stopAndRelease);
      if (output.trim()) resolve(output.trim());
      else reject(new Error(errors.trim() || "The computer action did not finish."));
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

export async function POST(request: Request) {
  const blocked = guard(request);
  if (blocked) return blocked;
  const computer = computerStatus();
  if (!computer.enabled) return fail(computer.reason, 403);

  const body = await request.json().catch(() => null);
  if (!ACTIONS.has(body?.action)) return fail("Unknown computer action.");
  const input = body.input && typeof body.input === "object" ? body.input : {};
  if (typeof input.text === "string" && input.text.length > 2000) return fail("That text is too long. Type it in smaller parts.");
  if (Number(input.duration) > 30) return fail("Waits and key holds are limited to 30 seconds.");
  try {
    return Response.json(JSON.parse(await runDriver({ action: body.action, input, window: Number(body.window) || 0 }, request.signal)));
  } catch (error) {
    // A killed action can leave keys or mouse buttons held down, so let go of everything.
    await runDriver({ action: "release", input: {}, window: 0 }).catch(() => {});
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "Computer action failed." });
  }
}
