import { computerStatus, guard, MODEL } from "../_lib/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const blocked = guard(request);
  if (blocked) return blocked;
  return Response.json({ chat: Boolean(process.env.ANTHROPIC_API_KEY), model: MODEL, computer: computerStatus() });
}
