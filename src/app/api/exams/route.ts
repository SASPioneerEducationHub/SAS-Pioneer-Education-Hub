import { NextResponse } from "next/server";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import {
  EXAM_SUBJECTS,
  getStudentGrade,
} from "@/lib/study-subsections";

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
    if (!studentSnapshot.exists || student?.studentClass !== studentClass) {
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
    const snapshot = await db.collection("examClasses").get();
    const stored = new Map<string, Record<string, unknown>>();
    snapshot.docs.forEach((doc) => {
      stored.set(doc.id, doc.data());
    });

    const grade = getStudentGrade(studentClass);
    if (!grade) {
      return NextResponse.json(
        { error: "শিক্ষার্থীর শ্রেণি সঠিক নয়।" },
        { status: 400 },
      );
    }

    const now = Date.now();
    const grades = [grade].map((gradeNumber) => {
      const subjects = EXAM_SUBJECTS.map((subject) => {
        const key = `grade-${gradeNumber}-${subject}`;
        const data = stored.get(key);
        const expiresAt =
          typeof data?.expiresAt === "string"
            ? Date.parse(data.expiresAt)
            : Number.NaN;
        const isLive =
          data?.isLive === true &&
          Number.isFinite(expiresAt) &&
          expiresAt > now;
        const isFree = data?.isFree !== false;
        const meetLink =
          typeof data?.meetLink === "string" &&
          /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(
            data.meetLink.trim(),
          )
            ? data.meetLink.trim()
            : "";

        return {
          subject,
          isLive,
          isFree,
          locked: isLive && !isFree && !isApproved,
          meetLink: isLive && (!isFree ? isApproved : true) ? meetLink : "",
          scheduleText:
            typeof data?.scheduleText === "string"
              ? data.scheduleText
              : "",
          title: typeof data?.title === "string" ? data.title : "",
          isResultPublished: data?.isResultPublished === true,
          resultLink:
            data?.isResultPublished === true &&
            typeof data?.resultLink === "string"
              ? data.resultLink
              : "",
          resultText:
            data?.isResultPublished === true &&
            typeof data?.resultText === "string"
              ? data.resultText
              : "",
          expiresAt:
            isLive && typeof data?.expiresAt === "string"
              ? data.expiresAt
              : null,
        };
      });

      return { grade: gradeNumber, subjects };
    });

    const response = NextResponse.json({
      grades,
      hasLiveExam: grades.some((grade) =>
        grade.subjects.some((subject) => subject.isLive),
      ),
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Failed to load exams:", error);
    return NextResponse.json(
      { error: "পরীক্ষার তথ্য লোড করা যায়নি।" },
      { status: 500 },
    );
  }
}
