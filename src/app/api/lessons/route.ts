import { NextResponse } from "next/server";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const subject = searchParams.get("subject")?.trim() || "";
  const studentClass = searchParams.get("studentClass")?.trim() || "";
  const studentId = searchParams.get("studentId")?.trim() || "";

  if (!subject || !studentClass || !studentId) {
    return NextResponse.json(
      { error: "বিষয়, শ্রেণি ও শিক্ষার্থী সেশন আবশ্যক।" },
      { status: 400 },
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

    const isApproved = student.approved === true;
    const snapshot = await db
      .collection("lessons")
      .where("subject", "==", subject)
      .get();

    const lessons = snapshot.docs
      .filter((doc) => doc.data().studentClass === studentClass)
      .map((doc) => {
        const data = doc.data();
        const isFree =
          subject.toLowerCase() !== "english" && data.isFree === true;
        const locked = !isFree && !isApproved;

        return {
          id: doc.id,
          module:
            typeof data.module === "string" ? data.module : "অন্যান্য",
          title: typeof data.title === "string" ? data.title : "Untitled lesson",
          contentBn: locked
            ? null
            : typeof data.contentBn === "string"
              ? data.contentBn
              : null,
          contentEn: locked
            ? null
            : typeof data.contentEn === "string"
              ? data.contentEn
              : null,
          questionBank: locked
            ? null
            : typeof data.questionBank === "string"
              ? data.questionBank
              : null,
          content:
            locked || data.contentBn || data.contentEn
              ? null
              : typeof data.content === "string"
                ? data.content
                : null,
          isFree,
          locked,
          createdAt:
            typeof data.createdAt === "string" ? data.createdAt : "",
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (lessons.length === 0) {
      return NextResponse.json({ lessons: [] });
    }

    return NextResponse.json({ lessons });
  } catch (error) {
    console.error("Failed to load lessons:", error);
    return NextResponse.json(
      { error: "Firestore থেকে lesson লোড করা যায়নি।" },
      { status: 500 },
    );
  }
}
