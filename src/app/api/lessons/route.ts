import { NextResponse } from "next/server";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { getFirebaseAdminStorageBucket } from "@/lib/firebase-storage";

async function readLessonText(
  data: FirebaseFirestore.DocumentData,
  field: "contentBn" | "contentEn" | "questionBank",
  bucket: ReturnType<typeof getFirebaseAdminStorageBucket> | null,
): Promise<string> {
  const inlineText = data[field];
  if (typeof inlineText === "string" && inlineText) return inlineText;

  const storagePath = data[`${field}StoragePath`];
  if (typeof storagePath !== "string" || !storagePath) return "";
  if (!bucket) {
    throw new Error("Firebase Storage bucket is unavailable for lesson text.");
  }

  const [buffer] = await bucket.file(storagePath).download();
  return buffer.toString("utf8");
}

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

    const lessonDocs = snapshot.docs.filter(
      (doc) => doc.data().studentClass === studentClass,
    );
    const needsStorage = lessonDocs.some((doc) => {
      const data = doc.data();
      const isFree =
        subject.toLowerCase() !== "english" && data.isFree === true;
      const accessible = isFree || isApproved;
      const fields =
        data.section === "study-note"
          ? ["contentBn", "contentEn"]
          : data.section === "question-bank"
            ? ["questionBank"]
            : ["contentBn", "contentEn", "questionBank"];
      return (
        accessible &&
        fields.some(
          (field) =>
            typeof data[`${field}StoragePath`] === "string" &&
            data[`${field}StoragePath`],
        )
      );
    });
    const bucket = needsStorage ? getFirebaseAdminStorageBucket() : null;
    const lessonGroups = await Promise.all(
      lessonDocs.map(async (doc) => {
        const data = doc.data();
        const isFree =
          subject.toLowerCase() !== "english" && data.isFree === true;
        const locked = !isFree && !isApproved;
        let contentBn = "";
        let contentEn = "";
        let questionBank = "";
        if (!locked) {
          if (data.section === "study-note") {
            [contentBn, contentEn] = await Promise.all([
              readLessonText(data, "contentBn", bucket),
              readLessonText(data, "contentEn", bucket),
            ]);
          } else if (data.section === "question-bank") {
            questionBank = await readLessonText(data, "questionBank", bucket);
          } else {
            [contentBn, contentEn, questionBank] = await Promise.all([
              readLessonText(data, "contentBn", bucket),
              readLessonText(data, "contentEn", bucket),
              readLessonText(data, "questionBank", bucket),
            ]);
          }
        }
        const legacyContent =
          typeof data.content === "string" ? data.content : "";
        const noteImageUrls = Array.isArray(data.imageUrls)
          ? data.imageUrls.filter(
              (url: unknown): url is string => typeof url === "string",
            )
          : [];
        const section =
          data.section === "study-note" || data.section === "question-bank"
            ? data.section
            : null;
        const title =
          typeof data.title === "string" ? data.title : "Untitled lesson";
        const moduleName =
          typeof data.module === "string" ? data.module : "অন্যান্য";
        const access = { isFree, locked };

        if (section) {
          return [
            {
              id: doc.id,
              section,
              module: moduleName,
              title,
              contentBn:
                !locked && section === "study-note" ? contentBn : null,
              contentEn:
                !locked && section === "study-note" ? contentEn : null,
              questionBank:
                !locked && section === "question-bank" ? questionBank : null,
              noteImageUrls:
                !locked && section === "study-note" ? noteImageUrls : [],
              content:
                !locked && section === "study-note"
                  ? legacyContent
                  : null,
              ...access,
              createdAt:
                typeof data.createdAt === "string" ? data.createdAt : "",
            },
          ];
        }

        const legacyNotesExist =
          Boolean(contentBn || contentEn || legacyContent) ||
          noteImageUrls.length > 0;
        const legacyQuestionsExist = Boolean(questionBank.trim());
        const legacySections: {
          id: string;
          section: "study-note" | "question-bank";
          module: string;
          title: string;
          contentBn: string | null;
          contentEn: string | null;
          questionBank: string | null;
          noteImageUrls: string[];
          content: string | null;
          isFree: boolean;
          locked: boolean;
          createdAt: string;
        }[] = [];

        if (legacyNotesExist || !legacyQuestionsExist) {
          legacySections.push({
            id:
              legacyQuestionsExist && legacyNotesExist
                ? `${doc.id}:study-note`
                : doc.id,
            section: "study-note",
            module: moduleName,
            title,
            contentBn: locked ? null : contentBn,
            contentEn: locked ? null : contentEn,
            questionBank: null,
            noteImageUrls: locked ? [] : noteImageUrls,
            content: locked ? null : legacyContent,
            ...access,
            createdAt:
              typeof data.createdAt === "string" ? data.createdAt : "",
          });
        }

        if (legacyQuestionsExist) {
          legacySections.push({
            id:
              legacyNotesExist
                ? `${doc.id}:question-bank`
                : doc.id,
            section: "question-bank",
            module: moduleName,
            title,
            contentBn: null,
            contentEn: null,
            questionBank: locked ? null : questionBank,
            noteImageUrls: [],
            content: null,
            ...access,
            createdAt:
              typeof data.createdAt === "string" ? data.createdAt : "",
          });
        }

        return legacySections;
      }),
    );
    const lessons = lessonGroups
      .flat()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (lessons.length === 0) {
      return NextResponse.json({ lessons: [] });
    }

    return NextResponse.json({ lessons });
  } catch (error) {
    console.error("Failed to load lessons:", error);
    return NextResponse.json(
      { error: "পাঠের কনটেন্ট লোড করা যায়নি।" },
      { status: 500 },
    );
  }
}
