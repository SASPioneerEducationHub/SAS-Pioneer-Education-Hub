import { NextResponse } from "next/server";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { storedNoteImagesToDataUrls } from "@/lib/lesson-images";
import {
  ALL_CLASSES,
  DEFAULT_STUDY_CHAPTER,
  PRIMARY_EDUCATION_MEDAL_GRADES,
  getStudentGrade,
  isStudyChapter,
  isStudySubsection,
  isSubjectApproved,
  isPrimaryEducationMedalSubject,
} from "@/lib/study-subsections";

function getStringRecord(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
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

    if (isPrimaryEducationMedalSubject(subject)) {
      const grade = getStudentGrade(studentClass);
      if (
        grade === null ||
        !PRIMARY_EDUCATION_MEDAL_GRADES.includes(
          grade as (typeof PRIMARY_EDUCATION_MEDAL_GRADES)[number],
        )
      ) {
        return NextResponse.json(
          { error: "প্রাথমিক শিক্ষা পদক ৩য় থেকে ৫ম শ্রেণির জন্য উন্মুক্ত।" },
          { status: 403 },
        );
      }
    }

    const isApproved = isSubjectApproved(student, subject);
    const snapshot = await db
      .collection("lessons")
      .where("subject", "==", subject)
      .get();

    const lessonDocs = snapshot.docs.filter((doc) => {
      const data = doc.data();
      const lessonClass =
        typeof data.studentClass === "string" ? data.studentClass : "";
      const isForThisStudent =
        lessonClass === studentClass || lessonClass === ALL_CLASSES;
      if (isPrimaryEducationMedalSubject(subject)) {
        const grade = getStudentGrade(studentClass);
        const lessonGrade = getStudentGrade(
          lessonClass,
        );
        return (
          grade !== null &&
          PRIMARY_EDUCATION_MEDAL_GRADES.includes(
            grade as (typeof PRIMARY_EDUCATION_MEDAL_GRADES)[number],
          ) &&
          (lessonClass === ALL_CLASSES ||
            (lessonGrade !== null &&
              PRIMARY_EDUCATION_MEDAL_GRADES.includes(
                lessonGrade as (typeof PRIMARY_EDUCATION_MEDAL_GRADES)[number],
              )))
        );
      }
      return isForThisStudent;
    });
    const lessonGroups = await Promise.all(
      lessonDocs.map(async (doc) => {
        const data = doc.data();
        const isFree = data.isFree === true;
        const locked = !isFree && !isApproved;
        let contentBn = "";
        let contentEn = "";
        let questionBank = "";
        if (!locked) {
          contentBn =
            typeof data.contentBn === "string" ? data.contentBn : "";
          contentEn =
            typeof data.contentEn === "string" ? data.contentEn : "";
          questionBank =
            typeof data.questionBank === "string" ? data.questionBank : "";
        }
        const legacyContent =
          typeof data.content === "string" ? data.content : "";
        const noteImageUrls = [
          ...(Array.isArray(data.imageUrls)
            ? data.imageUrls.filter(
                (url: unknown): url is string => typeof url === "string",
              )
            : []),
          ...storedNoteImagesToDataUrls(data.noteImages),
        ];
        const section =
          data.section === "study-note" || data.section === "question-bank"
            ? data.section
            : null;
        const studyCategory =
          typeof data.studyCategory === "string" &&
          isStudySubsection(subject, data.studyCategory)
            ? data.studyCategory
            : "legacy";
        const studyContent = getStringRecord(data.studyContent);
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
              studyChapter:
                section === "study-note"
                  ? isStudyChapter(data.studyChapter)
                    ? data.studyChapter
                    : DEFAULT_STUDY_CHAPTER
                  : null,
              studyCategory:
                section === "study-note" || section === "question-bank"
                  ? studyCategory
                  : null,
              studyContent:
                !locked && section === "study-note" ? studyContent : null,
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
          noteImageUrls.length > 0 ||
          (Array.isArray(data.noteImages) && data.noteImages.length > 0);
        const legacyQuestionsExist = Boolean(questionBank.trim());
        const legacySections: {
          id: string;
          section: "study-note" | "question-bank";
          studyChapter: number | null;
          studyCategory: string | null;
          studyContent: Record<string, string> | null;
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
            studyChapter: isStudyChapter(data.studyChapter)
              ? data.studyChapter
              : DEFAULT_STUDY_CHAPTER,
            studyCategory,
            studyContent: locked ? null : studyContent,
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
            studyChapter: null,
            studyCategory: null,
            studyContent: null,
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
