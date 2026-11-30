import { NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

export async function GET(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  const studentClass =
    new URL(req.url).searchParams.get("studentClass")?.trim() || "";

  if (!studentClass) {
    return NextResponse.json(
      { error: "শ্রেণি নির্বাচন করুন।" },
      { status: 400 },
    );
  }

  try {
    const snapshot = await getFirebaseAdminFirestore()
      .collection("lessons")
      .where("studentClass", "==", studentClass)
      .get();

    const lessons = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        const subject = typeof data.subject === "string" ? data.subject : "";

        return {
          id: doc.id,
          subject,
          module:
            typeof data.module === "string" ? data.module : "অন্যান্য",
          title: typeof data.title === "string" ? data.title : "Untitled lesson",
          isFree: subject.toLowerCase() !== "english" && data.isFree === true,
          createdAt:
            typeof data.createdAt === "string" ? data.createdAt : "",
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({ lessons });
  } catch (error) {
    console.error("Failed to load lessons for admin:", error);
    return NextResponse.json(
      { error: "Firestore থেকে lesson লোড করা যায়নি।" },
      { status: 500 },
    );
  }
}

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
    const moduleName =
      typeof body?.module === "string" ? body.module.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const contentBn =
      typeof body?.contentBn === "string" ? body.contentBn.trim() : "";
    const contentEn =
      typeof body?.contentEn === "string" ? body.contentEn.trim() : "";
    const questionBank =
      typeof body?.questionBank === "string"
        ? body.questionBank.trim()
        : "";
    const isFree = body?.isFree;

    if (!studentClass || !subject || !moduleName || !title) {
      return NextResponse.json(
        { error: "শ্রেণি, বিষয়, মডিউল ও শিরোনাম পূরণ করুন।" },
        { status: 400 },
      );
    }

    if (!contentBn && !contentEn && !questionBank) {
      return NextResponse.json(
        { error: "বাংলা/ইংরেজি লেখা অথবা প্রশ্নব্যাংক যোগ করুন।" },
        { status: 400 },
      );
    }

    if (
      [contentBn, contentEn, questionBank].some(
        (value) => value.length > 100_000,
      )
    ) {
      return NextResponse.json(
        { error: "প্রতিটি লেখা বা প্রশ্নব্যাংক ১০০,০০০ অক্ষরের মধ্যে হতে হবে।" },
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
      module: moduleName,
      title,
      contentBn,
      contentEn,
      questionBank,
      isFree: subject.toLowerCase() !== "english" && isFree,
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

export async function PATCH(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const body = await req.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    const requestedIsFree = body?.isFree;

    if (!id || typeof requestedIsFree !== "boolean") {
      return NextResponse.json(
        { error: "Lesson id and access status are required." },
        { status: 400 },
      );
    }

    const lessonRef = getFirebaseAdminFirestore()
      .collection("lessons")
      .doc(id);
    const lessonSnapshot = await lessonRef.get();

    if (!lessonSnapshot.exists) {
      return NextResponse.json(
        { error: "Lesson পাওয়া যায়নি।" },
        { status: 404 },
      );
    }

    const subject = lessonSnapshot.data()?.subject;
    const isFree =
      typeof subject === "string" && subject.toLowerCase() === "english"
        ? false
        : requestedIsFree;

    await lessonRef.update({
      isFree,
      updatedAt: new Date().toISOString(),
    });

    return NextResponse.json({ id, isFree });
  } catch (error) {
    console.error("Failed to update lesson access:", error);
    return NextResponse.json(
      { error: "Lesson-এর access status পরিবর্তন করা যায়নি।" },
      { status: 500 },
    );
  }
}
