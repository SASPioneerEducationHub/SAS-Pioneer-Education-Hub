import { NextRequest, NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { EXAM_SUBJECTS, SYLLABUS_CLASSES } from "@/lib/study-subsections";

export async function GET(req: NextRequest) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const snapshot = await getFirebaseAdminFirestore()
      .collection("examClasses")
      .get();
    const stored = new Map<string, Record<string, unknown>>();
    snapshot.docs.forEach((doc) => {
      stored.set(doc.id, doc.data());
    });

    const grades = SYLLABUS_CLASSES.map((grade) => ({
      grade,
      subjects: EXAM_SUBJECTS.map((subject) => {
        const data = stored.get(`grade-${grade}-${subject}`);
        return {
          subject,
          isLive: data?.isLive === true,
          isFree: data?.isFree !== false,
          meetLink: typeof data?.meetLink === "string" ? data.meetLink : "",
          scheduleText:
            typeof data?.scheduleText === "string" ? data.scheduleText : "",
          title: typeof data?.title === "string" ? data.title : "",
          isResultPublished: data?.isResultPublished === true,
          resultLink:
            typeof data?.resultLink === "string" ? data.resultLink : "",
          resultText:
            typeof data?.resultText === "string" ? data.resultText : "",
          expiresAt:
            typeof data?.expiresAt === "string" ? data.expiresAt : null,
        };
      }),
    }));

    return NextResponse.json({ grades });
  } catch (error) {
    console.error("Failed to load exam settings:", error);
    return NextResponse.json(
      { error: "পরীক্ষার সেটিংস লোড করা যায়নি।" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const body = await req.json();
    const grade = Number(body?.grade);
    const subject =
      typeof body?.subject === "string" ? body.subject.trim() : "";
    const isLive = body?.isLive === true;
    const isFree = body?.isFree !== false;
    const meetLink =
      typeof body?.meetLink === "string" ? body.meetLink.trim() : "";
    const scheduleText =
      typeof body?.scheduleText === "string"
        ? body.scheduleText.trim()
        : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const isResultPublished = body?.isResultPublished === true;
    const resultLink =
      typeof body?.resultLink === "string" ? body.resultLink.trim() : "";
    const resultText =
      typeof body?.resultText === "string" ? body.resultText.trim() : "";

    if (!SYLLABUS_CLASSES.includes(grade)) {
      return NextResponse.json(
        { error: "প্রথম থেকে দ্বাদশ শ্রেণির একটি শ্রেণি নির্বাচন করুন।" },
        { status: 400 },
      );
    }
    if (!EXAM_SUBJECTS.includes(subject as (typeof EXAM_SUBJECTS)[number])) {
      return NextResponse.json(
        { error: "সঠিক পরীক্ষার বিষয় নির্বাচন করুন।" },
        { status: 400 },
      );
    }
    if (
      isLive &&
      !/^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(meetLink)
    ) {
      return NextResponse.json(
        { error: "লাইভ করতে বৈধ Google Meet লিংক দিন।" },
        { status: 400 },
      );
    }
    if (
      isResultPublished &&
      resultLink &&
      !/^https?:\/\//i.test(resultLink)
    ) {
      return NextResponse.json(
        { error: "ফলাফলের লিংক বৈধ http বা https URL হতে হবে।" },
        { status: 400 },
      );
    }

    const expiresAt = isLive
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : null;

    await getFirebaseAdminFirestore()
      .collection("examClasses")
      .doc(`grade-${grade}-${subject}`)
      .set(
        {
          grade,
          subject,
          isLive,
          isFree,
          meetLink,
          scheduleText,
          title,
          isResultPublished,
          resultLink,
          resultText,
          expiresAt,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );

    return NextResponse.json({
      success: true,
      message: isLive
        ? `${subject} পরীক্ষা ২৪ ঘণ্টার জন্য লাইভ করা হয়েছে।`
        : `${subject} পরীক্ষার লাইভ স্ট্যাটাস বন্ধ করা হয়েছে।`,
    });
  } catch (error) {
    console.error("Failed to save exam:", error);
    return NextResponse.json(
      { error: "পরীক্ষার সেটিংস সেভ করা যায়নি।" },
      { status: 500 },
    );
  }
}
