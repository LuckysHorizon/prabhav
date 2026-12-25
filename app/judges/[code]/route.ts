import { redirect } from "next/navigation";
import { welcome } from "../../../lib/gate.ts";

/** A judge's private link. It opens the studio without the daily share for each device. */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  // A wrong or old link still opens the studio, with the normal limits.
  await welcome(code).catch(() => false);
  redirect("/studio");
}
