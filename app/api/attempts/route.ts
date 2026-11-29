import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/src/lib/supabaseServer";

type AttemptEvent = {
  ts: number;
  event: string;
  stage: string;
  outcome: "correct" | "mistake" | "hint";
};

type AttemptPayload = {
  learnerName?: string;
  scenarioId?: string;
  startedAt?: number;
  scores: {
    safety: number;
    order: number;
    diagnosis: number;
    comms: number;
  };
  weightedScore: number;
  badge: string;
  mistakes: string[];
  events?: AttemptEvent[];
};

type StoredAttempt = AttemptPayload & {
  id: string;
  endedAt: string;
};

// Local in-memory fallback store when Supabase env vars are not set
const localAttempts: StoredAttempt[] = [];

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("attempts")
      .select("id, learner_name, scenario_id, ended_at, scores, weighted_score, badge, mistakes")
      .order("ended_at", { ascending: false })
      .limit(30);

    if (!error && data) {
      return NextResponse.json({ attempts: data, source: "supabase" });
    }
  }

  return NextResponse.json({
    attempts: localAttempts.map((a) => ({
      id: a.id,
      learner_name: a.learnerName ?? "Trainee",
      scenario_id: a.scenarioId ?? "blackout-night-shift",
      ended_at: a.endedAt,
      scores: a.scores,
      weighted_score: a.weightedScore,
      badge: a.badge,
      mistakes: a.mistakes,
    })),
    source: "local",
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as AttemptPayload;
    const endedAt = new Date().toISOString();
    const supabase = getSupabaseServerClient();

    if (supabase) {
      const { data: attemptRow, error } = await supabase
        .from("attempts")
        .insert({
          learner_name: body.learnerName ?? "Trainee",
          scenario_id: body.scenarioId ?? "blackout-night-shift",
          started_at: body.startedAt
            ? new Date(body.startedAt).toISOString()
            : endedAt,
          ended_at: endedAt,
          scores: body.scores,
          weighted_score: body.weightedScore,
          badge: body.badge,
          mistakes: body.mistakes ?? [],
        })
        .select("id")
        .single();

      if (!error && attemptRow) {
        if (Array.isArray(body.events) && body.events.length > 0) {
          await supabase.from("events").insert(
            body.events.map((ev) => ({
              attempt_id: attemptRow.id,
              ts: new Date(ev.ts).toISOString(),
              intent: ev.event,
              stage: ev.stage,
              outcome: ev.outcome,
            }))
          );
        }
        return NextResponse.json({ id: attemptRow.id, saved: "supabase" });
      }
    }

    const id = crypto.randomUUID();
    localAttempts.unshift({
      ...body,
      id,
      endedAt,
    });
    if (localAttempts.length > 50) localAttempts.pop();

    return NextResponse.json({ id, saved: "local" });
  } catch {
    return NextResponse.json({ error: "Invalid attempt payload" }, { status: 400 });
  }
}
