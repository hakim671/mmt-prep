import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { nextQuestion } from "@/lib/engine";

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || u.role !== "STUDENT") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const subject = new URL(req.url).searchParams.get("subject") ?? "";
  return NextResponse.json(await nextQuestion(u.id, subject));
}
