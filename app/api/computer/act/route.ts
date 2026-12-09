import { spawn } from "child_process";
import path from "path";
import { computerStatus, fail, guard } from "../../_lib/server";

export const dynamic = "force-dynamic";

const ACTIONS = new Set([
  "screenshot", "zoom", "left_click", "right_click", "middle_click", "double_click", "triple_click", "left_click_drag",
  "mouse_move", "left_mouse_down", "left_mouse_up", "cursor_position", "scroll", "type", "key", "hold_key", "wait",
]);

// The action travels as JSON on stdin, never as part of a command line.
function runDriver(payload: unknown): Promise<string> {
  return new Promise((resolve, reject) => {
    const script = path.join(process.cwd(), "scripts", "computer.ps1");
    const child = spawn(process.env.NOVA_POWERSHELL || "powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script], { windowsHide: true });
    let output = "";
    let errors = "";
    const timer = setTimeout(() => child.kill(), 60000);
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (errors += chunk));
    child.on("error", reject);
    child.on("close", () => {
      clearTimeout(timer);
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
  try {
    return Response.json(JSON.parse(await runDriver({ action: body.action, input: body.input ?? {}, window: body.window ?? 0 })));
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "Computer action failed." });
  }
}
