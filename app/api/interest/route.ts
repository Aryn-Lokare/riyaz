import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/interest
 * Body: { email: string; vote?: string }
 *
 * Stub – replace with real persistence (Supabase, Resend, etc.)
 * Returns 200 on success; never 500 for input errors (return 400 instead).
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; vote?: string };

    const email = (body.email ?? "").trim().toLowerCase();
    const vote = (body.vote ?? "").trim();

    // Basic validation
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
    }

    // TODO: persist to Supabase / mailing list
    console.log("[/api/interest] stub received:", { email, vote });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[/api/interest] error:", err);
    return NextResponse.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
