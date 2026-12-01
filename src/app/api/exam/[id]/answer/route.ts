import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { saveExamAnswer } from "@/lib/exams";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u || u.role !== "STUDENT") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.order !== "number") return NextResponse.json({ error: "bad request" }, { status: 400 });
  const ok = await saveExamAnswer(id, u.id, body.order, body.answer, Number(body.timeMs) || 0);
  return NextResponse.json({ ok }, { status: ok ? 200 : 409 });
}
