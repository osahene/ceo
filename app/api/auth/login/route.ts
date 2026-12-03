import { NextRequest } from "next/server";
import { json, signIn } from "@/app/lib/bff/server";

/** CEO email + password sign-in. Tokens go into httpOnly cookies; the body only has the user. */
export async function POST(req: NextRequest) {
  const { email, password } = await req.json().catch(() => ({}));
  if (!email || !password) return json({ detail: "Enter your email and password." }, 400);
  return signIn(req, "/account/login/", { email, password });
}
