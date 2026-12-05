import { NextResponse } from "next/server";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { getStudentGrade } from "@/lib/study-subsections";

export type LiveClass = {
  grade: number;
  isLive: boolean;
  isFree: boolean;
  locked: boolean;
  meetLink: string;
  subject: string;
  topic: string;
  scheduleText: string;
};

export async function GET(req: Request) {
  const searchParams = new URL(req.url).searchParams;
  const studentId = searchParams.get("studentId")?.trim() || "";
  const studentClass = searchParams.get("studentClass")?.trim() || "";

  if (!studentId || !studentClass) {
    return NextResponse.json(
      { error: "লগইন করা শিক্ষার্থী সেশন আবশ্যক।" },
      { status: 401 },
    );
  }

  try {
    const db = getFirebaseAdminFirestore();
    const studentSnapshot = await db.collection("students").doc(studentId).get();
    const student = studentSnapshot.data();

    if (
      !studentSnapshot.exists ||
      student?.studentClass !== studentClass
    ) {
      return NextResponse.json(
        { error: "শিক্ষার্থী সেশন যাচাই করা যায়নি।" },
        { status: 401 },
      );
    }

    const expiresAt =
      typeof student?.accessExpiresAt === "string"
        ? Date.parse(student.accessExpiresAt)
        : Number.NaN;
    const isApproved =
      student?.approved === true &&
      (!Number.isFinite(expiresAt) || expiresAt > Date.now());
    const snapshot = await db.collection("liveClasses").get();
    const stored = new Map<number, LiveClass>();

    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      const grade =
        typeof data.grade === "number" &&
        Number.isInteger(data.grade) &&
        data.grade >= 1 &&
        data.grade <= 12
          ? data.grade
          : null;
      if (!grade) return;

      const isLive = data.isLive === true;
      const isFree = data.isFree !== false;
      const locked = isLive && !isFree && !isApproved;
      const meetLink =
        typeof data.meetLink === "string" &&
        /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(
          data.meetLink.trim(),
        )
          ? data.meetLink.trim()
          : "";

      stored.set(grade, {
        grade,
        isLive,
        isFree,
        locked,
        meetLink: isLive && !locked ? meetLink : "",
        subject:
          typeof data.subject === "string" ? data.subject.trim() : "",
        topic: typeof data.topic === "string" ? data.topic.trim() : "",
        scheduleText:
          typeof data.scheduleText === "string"
            ? data.scheduleText.trim()
            : "",
      });
    });

    const grade = getStudentGrade(studentClass);
    if (!grade) {
      return NextResponse.json(
        { error: "শিক্ষার্থীর শ্রেণি সঠিক নয়।" },
        { status: 400 },
      );
    }

    const liveClasses = [
      stored.get(grade) || {
          grade,
          isLive: false,
          isFree: true,
          locked: false,
          meetLink: "",
          subject: "",
          topic: "",
          scheduleText: "",
        },
    ];

    const response = NextResponse.json({
      liveClasses,
      hasLiveClass: liveClasses.some((item) => item.isLive),
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Failed to load live classes:", error);
    return NextResponse.json(
      { error: "লাইভ ক্লাসের তথ্য লোড করা যায়নি।" },
      { status: 500 },
    );
  }
}
