import { getCurrentUser, toPublicUser } from "@/lib/server/auth";
import { ok } from "@/lib/server/utils";

export async function GET() {
  const user = await getCurrentUser();
  return ok({ user: user ? toPublicUser(user) : null });
}
