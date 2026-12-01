import { NextRequest, NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

function gradeLabel(grade: number): string {
  const labels = [
    "প্রথম",
    "দ্বিতীয়",
    "তৃতীয়",
    "চতুর্থ",
    "পঞ্চম",
    "ষষ্ঠ",
    "সপ্তম",
    "অষ্টম",
    "নবম",
    "দশম",
    "একাদশ",
    "দ্বাদশ",
  ];
  return `${labels[grade - 1]} শ্রেণি`;
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const snapshot = await getFirebaseAdminFirestore()
      .collection("liveClasses")
      .get();
    const stored = new Map<number, Record<string, unknown>>();
    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      if (typeof data.grade === "number") {
        stored.set(data.grade, data);
      }
    });

    const liveClasses = Array.from({ length: 12 }, (_, index) => {
      const grade = index + 1;
      const data = stored.get(grade);
      return {
        grade,
        gradeLabel: gradeLabel(grade),
        isLive: data?.isLive === true,
        isFree: data?.isFree !== false,
        meetLink: typeof data?.meetLink === "string" ? data.meetLink : "",
        subject: typeof data?.subject === "string" ? data.subject : "",
        topic: typeof data?.topic === "string" ? data.topic : "",
        scheduleText:
          typeof data?.scheduleText === "string" ? data.scheduleText : "",
      };
    });

    return NextResponse.json({ liveClasses });
  } catch (error) {
    console.error("Failed to load live class settings:", error);
    return NextResponse.json(
      { error: "লাইভ ক্লাসের সেটিংস লোড করা যায়নি।" },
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
    const isLive = body?.isLive === true;
    const isFree = body?.isFree !== false;
    const meetLink =
      typeof body?.meetLink === "string" ? body.meetLink.trim() : "";
    const subject =
      typeof body?.subject === "string" ? body.subject.trim() : "";
    const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
    const scheduleText =
      typeof body?.scheduleText === "string"
        ? body.scheduleText.trim()
        : "";

    if (!Number.isInteger(grade) || grade < 1 || grade > 12) {
      return NextResponse.json(
        { error: "প্রথম থেকে দ্বাদশ শ্রেণির একটি শ্রেণি নির্বাচন করুন।" },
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

    await getFirebaseAdminFirestore()
      .collection("liveClasses")
      .doc(`grade-${grade}`)
      .set(
        {
          grade,
          isLive,
          isFree,
          meetLink,
          subject,
          topic,
          scheduleText,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );

    return NextResponse.json({
      success: true,
      message: `${gradeLabel(grade)}-এর লাইভ ক্লাস সেটিংস সেভ হয়েছে।`,
    });
  } catch (error) {
    console.error("Failed to save live class:", error);
    return NextResponse.json(
      { error: "লাইভ ক্লাসের সেটিংস সেভ করা যায়নি।" },
      { status: 500 },
    );
  }
}
