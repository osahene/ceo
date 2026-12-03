import { NextRequest } from "next/server";
import { backendPost, isSameOrigin, json } from "@/app/lib/bff/server";

const STEPS = new Set(["request", "verify-answers", "confirm"]);

/** Forgot-password flow (security questions). Public - no session involved. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!STEPS.has(step)) return json({ detail: "Not found." }, 404);
  if (!isSameOrigin(req)) return json({ detail: "Cross-site request blocked." }, 403);
  try {
    const { status, data } = await backendPost(`/account/password-reset/${step}/`, req, await req.json().catch(() => ({})));
    return json(data, status);
  } catch {
    return json({ detail: "The server can't be reached." }, 503);
  }
}
