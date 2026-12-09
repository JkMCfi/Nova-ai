import { chatProvider, computerStatus, guard } from "../_lib/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const blocked = guard(request);
  if (blocked) return blocked;
  const provider = chatProvider();
  return Response.json({ chat: Boolean(provider), model: provider?.model ?? "", provider: provider?.name ?? "", computer: computerStatus() });
}
