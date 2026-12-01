import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { finishExam } from "@/lib/exams";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u || u.role !== "STUDENT") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const exam = await db.exam.findFirst({ where: { id, userId: u.id } });
  if (!exam) return NextResponse.json({ error: "not found" }, { status: 404 });
  await finishExam(id);
  return NextResponse.json({ ok: true });
}
