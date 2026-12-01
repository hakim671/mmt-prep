import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { answerQuestion } from "@/lib/engine";

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u || u.role !== "STUDENT") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.questionId !== "string") return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    const res = await answerQuestion(u.id, {
      questionId: body.questionId, answer: body.answer, timeMs: Number(body.timeMs) || 0, mode: String(body.mode ?? "PRACTICE"),
    });
    return NextResponse.json(res);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  }
}
