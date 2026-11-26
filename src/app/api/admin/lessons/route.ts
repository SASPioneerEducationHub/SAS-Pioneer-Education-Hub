import { NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

export async function POST(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const body = await req.json();
    const studentClass =
      typeof body?.studentClass === "string" ? body.studentClass.trim() : "";
    const subject =
      typeof body?.subject === "string" ? body.subject.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const content =
      typeof body?.content === "string" ? body.content.trim() : "";
    const isFree = body?.isFree;

    if (!studentClass || !subject || !title || !content) {
      return NextResponse.json(
        { error: "শ্রেণি, বিষয়, শিরোনাম ও সারসংক্ষেপ/কন্টেন্ট পূরণ করুন।" },
        { status: 400 },
      );
    }

    if (typeof isFree !== "boolean") {
      return NextResponse.json(
        { error: "ফ্রি বা লক স্ট্যাটাস নির্বাচন করুন।" },
        { status: 400 },
      );
    }

    const now = new Date().toISOString();
    const lesson = {
      studentClass,
      subject,
      title,
      content,
      isFree,
      createdAt: now,
      updatedAt: now,
    };

    const doc = await getFirebaseAdminFirestore()
      .collection("lessons")
      .add(lesson);

    return NextResponse.json(
      { id: doc.id, ...lesson },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create lesson:", error);
    return NextResponse.json(
      { error: "Firestore-এ lesson সেভ করা যায়নি।" },
      { status: 500 },
    );
  }
}
