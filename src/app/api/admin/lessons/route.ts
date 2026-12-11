import { NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import {
  parseInlineImageDataUrls,
  storedNoteImagesToDataUrls,
} from "@/lib/lesson-images";
import {
  LESSON_FIRESTORE_CONTENT_MAX_BYTES,
  LESSON_FIRESTORE_DOCUMENT_MAX_BYTES,
  LESSON_IMAGE_MAX_COUNT,
  LESSON_REQUEST_MAX_BYTES,
  LESSON_TEXT_MAX_BYTES,
  type LessonSection,
} from "@/lib/lesson-content";
import {
  ALL_CLASSES,
  ALL_STUDY_CLASSES,
  DEFAULT_STUDY_CHAPTER,
  getStudySubsection,
  isStudySubsection,
  isStudyChapter,
  isSyllabusSubject,
  isPrimaryEducationMedalSubject,
  PRIMARY_EDUCATION_MEDAL_GRADES,
  getStudentGrade,
  SYLLABUS_CLASSES,
} from "@/lib/study-subsections";

function isLessonSection(value: string): value is LessonSection {
  return value === "study-note" || value === "question-bank";
}

function parseImageUrls(value: unknown): string[] | null {
  let urls: string[];
  if (value === null || value === undefined) {
    urls = [];
  } else if (typeof value === "string") {
    urls = value
      .split(/\r?\n/)
      .map((url) => url.trim())
      .filter(Boolean);
  } else if (
    Array.isArray(value) &&
    value.every((url): url is string => typeof url === "string")
  ) {
    urls = value.map((url) => url.trim()).filter(Boolean);
  } else {
    return null;
  }

  for (const value of urls) {
    if (value.length > 2048) return null;
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || url.username || url.password) {
        return null;
      }
    } catch {
      return null;
    }
  }

  return urls;
}

function parseStudyContent(
  value: unknown,
  subject: string,
  categoryId: string,
): Record<string, string> | null {
  const subsection = getStudySubsection(subject, categoryId);
  if (!subsection) return null;

  let content = value;
  if (content === null || content === undefined || content === "") return {};
  if (typeof content === "string") {
    try {
      content = JSON.parse(content);
    } catch {
      return null;
    }
  }
  if (
    typeof content !== "object" ||
    content === null ||
    Array.isArray(content)
  ) {
    return null;
  }

  const contentRecord = content as Record<string, unknown>;
  const allowedFields = new Set(subsection.fields.map((field) => field.key));
  if (Object.keys(contentRecord).some((key) => !allowedFields.has(key))) {
    return null;
  }

  const parsedContent: Record<string, string> = {};
  let hasContent = false;
  for (const field of subsection.fields) {
    const fieldValue = contentRecord[field.key];
    if (fieldValue === undefined) {
      parsedContent[field.key] = "";
      continue;
    }
    if (
      typeof fieldValue !== "string" ||
      Buffer.byteLength(fieldValue, "utf8") > LESSON_TEXT_MAX_BYTES
    ) {
      return null;
    }
    if (field.type === "select" && !field.options?.includes(fieldValue)) {
      return null;
    }
    parsedContent[field.key] = fieldValue.trim();
    hasContent ||= Boolean(fieldValue.trim());
  }
  if (!hasContent) return {};

  if (categoryId === "matching") {
    let pairs = 0;
    for (let index = 1; index <= 4; index += 1) {
      const left = parsedContent[`left${index}`];
      const right = parsedContent[`right${index}`];
      if (Boolean(left) !== Boolean(right)) return null;
      if (left && right) pairs += 1;
    }
    return pairs > 0 ? parsedContent : null;
  }

  return subsection.fields.every((field) =>
    parsedContent[field.key]?.trim(),
  )
    ? parsedContent
    : null;
}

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
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  const searchParams = new URL(req.url).searchParams;
  const id = searchParams.get("id")?.trim() || "";
  if (id) {
    try {
      const snapshot = await getFirebaseAdminFirestore()
        .collection("lessons")
        .doc(id)
        .get();
      if (!snapshot.exists) {
        return NextResponse.json(
          { error: "Lesson পাওয়া যায়নি।" },
          { status: 404 },
        );
      }

      const data = snapshot.data() || {};
      if (
        data.section === "question-bank" ||
        (typeof data.questionBank === "string" &&
          data.questionBank.trim())
      ) {
        return NextResponse.json(
          { error: "প্রশ্ন ব্যাংক সম্পাদনার জন্য উপলভ্য নয়।" },
          { status: 400 },
        );
      }
      const subject = typeof data.subject === "string" ? data.subject : "";
      const categoryId =
        typeof data.studyCategory === "string" &&
        isStudySubsection(subject, data.studyCategory)
          ? data.studyCategory
          : "legacy";
      const legacyImageUrls = Array.isArray(data.imageUrls)
        ? data.imageUrls.filter(
            (url: unknown): url is string => typeof url === "string",
          )
        : [];
      const noteImageUrls = [
        ...legacyImageUrls,
        ...storedNoteImagesToDataUrls(data.noteImages),
      ];

      return NextResponse.json({
        lesson: {
          id: snapshot.id,
          studentClass:
            typeof data.studentClass === "string" ? data.studentClass : "",
          subject,
          module:
            typeof data.module === "string" ? data.module : "অন্যান্য",
          section: "study-note",
          canEditStudy: true,
          studyCategory: categoryId,
          studyChapter: isSyllabusSubject(subject)
            ? typeof data.studyChapter === "number" &&
              (data.studyChapter === ALL_STUDY_CLASSES ||
                SYLLABUS_CLASSES.includes(data.studyChapter))
              ? data.studyChapter
              : DEFAULT_STUDY_CHAPTER
            : isStudyChapter(data.studyChapter)
              ? data.studyChapter
              : DEFAULT_STUDY_CHAPTER,
          studyContent: getStringRecord(data.studyContent),
          title: typeof data.title === "string" ? data.title : "",
          contentBn:
            typeof data.contentBn === "string"
              ? data.contentBn
              : typeof data.content === "string"
                ? data.content
                : "",
          contentEn: typeof data.contentEn === "string" ? data.contentEn : "",
          imageUrls: noteImageUrls,
          isFree: data.isFree === true,
        },
      });
    } catch (error) {
      console.error("Failed to load lesson for editing:", error);
      return NextResponse.json(
        { error: "Lesson সম্পাদনার জন্য লোড করা যায়নি।" },
        { status: 500 },
      );
    }
  }

  const studentClass = searchParams.get("studentClass")?.trim() || "";
  const subject = searchParams.get("subject")?.trim() || "";

  if (!studentClass) {
    return NextResponse.json(
      { error: "শ্রেণি নির্বাচন করুন।" },
      { status: 400 },
    );
  }

  try {
    const db = getFirebaseAdminFirestore();
    const snapshot = isPrimaryEducationMedalSubject(subject)
      ? await db.collection("lessons").where("subject", "==", subject).get()
      : studentClass === ALL_CLASSES
        ? await db.collection("lessons").where("studentClass", "==", ALL_CLASSES).get()
        : await db.collection("lessons").get();

    const docs = isPrimaryEducationMedalSubject(subject)
      ? snapshot.docs.filter((doc) => {
          const lessonClass =
            typeof doc.data().studentClass === "string"
              ? doc.data().studentClass
              : "";
          if (lessonClass === ALL_CLASSES) return true;
          const grade = getStudentGrade(
            lessonClass,
          );
          return (
            grade !== null &&
            PRIMARY_EDUCATION_MEDAL_GRADES.includes(
              grade as (typeof PRIMARY_EDUCATION_MEDAL_GRADES)[number],
            )
          );
        })
      : snapshot.docs.filter((doc) => {
          if (studentClass === ALL_CLASSES) return true;
          const lessonClass =
            typeof doc.data().studentClass === "string"
              ? doc.data().studentClass
              : "";
          return lessonClass === studentClass || lessonClass === ALL_CLASSES;
        });

    const lessons = docs
      .map((doc) => {
        const data = doc.data();
        const subject = typeof data.subject === "string" ? data.subject : "";
        const hasQuestionBank =
          typeof data.questionBank === "string" &&
          data.questionBank.trim().length > 0;
        const hasStudyNote =
          (typeof data.contentBn === "string" &&
            data.contentBn.trim().length > 0) ||
          (typeof data.contentEn === "string" &&
            data.contentEn.trim().length > 0) ||
          (typeof data.content === "string" &&
            data.content.trim().length > 0) ||
          (Array.isArray(data.imageUrls) && data.imageUrls.length > 0);

        const section: LessonSection =
          data.section === "study-note" || data.section === "question-bank"
            ? data.section
            : hasQuestionBank && !hasStudyNote
              ? "question-bank"
              : "study-note";

        return {
          id: doc.id,
          subject,
          module:
            typeof data.module === "string" ? data.module : "অন্যান্য",
          section,
          canEditStudy:
            data.section !== "question-bank" && !hasQuestionBank,
          studyCategory:
            typeof data.studyCategory === "string" &&
            isStudySubsection(subject, data.studyCategory)
              ? data.studyCategory
              : "legacy",
          studyChapter:
            section === "study-note"
              ? isSyllabusSubject(subject)
                ? typeof data.studyChapter === "number" &&
                  (data.studyChapter === ALL_STUDY_CLASSES ||
                    SYLLABUS_CLASSES.includes(data.studyChapter))
                  ? data.studyChapter
                  : DEFAULT_STUDY_CHAPTER
                : isStudyChapter(data.studyChapter)
                  ? data.studyChapter
                  : DEFAULT_STUDY_CHAPTER
              : null,
          title: typeof data.title === "string" ? data.title : "Untitled lesson",
          isFree: data.isFree === true,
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

async function saveLesson(req: Request, isUpdate: boolean) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const requestLength = Number(req.headers.get("content-length") || 0);
    if (requestLength > LESSON_REQUEST_MAX_BYTES) {
      return NextResponse.json(
        { error: "নোটের মোট কনটেন্ট Firestore সীমার মধ্যে রাখতে ছবি কমপ্রেস করুন।" },
        { status: 413 },
      );
    }

    let studentClass = "";
    let subject = "";
    let lessonId = "";
    let moduleName = "";
    let title = "";
    let sectionValue = "";
    let studyCategory = "";
    let studyChapterValue = "";
    let studyContentValue: unknown = {};
    let contentBn = "";
    let contentEn = "";
    let questionBank = "";
    let isFreeValue = "";
    let imageUrls: string[] | null = [];
    let inlineImages = parseInlineImageDataUrls([]);

    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      const readText = (key: string) => {
        const value = form.get(key);
        return typeof value === "string" ? value.trim() : "";
      };

      studentClass = readText("studentClass");
      subject = readText("subject");
      lessonId = readText("id");
      moduleName = readText("module");
      title = readText("title");
      sectionValue = readText("section");
      studyCategory = readText("studyCategory");
      studyChapterValue = readText("studyChapter");
      studyContentValue = form.get("studyContent");
      contentBn = readText("contentBn");
      contentEn = readText("contentEn");
      questionBank = readText("questionBank");
      isFreeValue = readText("isFree");
      imageUrls = parseImageUrls(form.get("imageUrls"));
      inlineImages = parseInlineImageDataUrls(form.get("imageDataUrls"));
      if (form.getAll("images").length > 0) {
        return NextResponse.json(
          { error: "ছবি কমপ্রেস করে আবার আপলোড করুন।" },
          { status: 400 },
        );
      }
    } else {
      const body = await req.json();
      studentClass =
        typeof body?.studentClass === "string" ? body.studentClass.trim() : "";
      subject = typeof body?.subject === "string" ? body.subject.trim() : "";
      lessonId = typeof body?.id === "string" ? body.id.trim() : "";
      moduleName =
        typeof body?.module === "string" ? body.module.trim() : "";
      title = typeof body?.title === "string" ? body.title.trim() : "";
      sectionValue =
        typeof body?.section === "string" ? body.section.trim() : "";
      studyCategory =
        typeof body?.studyCategory === "string"
          ? body.studyCategory.trim()
          : "";
      studyChapterValue =
        typeof body?.studyChapter === "number" ||
        typeof body?.studyChapter === "string"
          ? String(body.studyChapter).trim()
          : "";
      studyContentValue = body?.studyContent;
      contentBn =
        typeof body?.contentBn === "string" ? body.contentBn.trim() : "";
      contentEn =
        typeof body?.contentEn === "string" ? body.contentEn.trim() : "";
      questionBank =
        typeof body?.questionBank === "string"
          ? body.questionBank.trim()
          : "";
      isFreeValue =
        typeof body?.isFree === "boolean" ? String(body.isFree) : "";
      imageUrls = parseImageUrls(body?.imageUrls);
      inlineImages = parseInlineImageDataUrls(body?.imageDataUrls);
    }

    if (!studentClass || !subject || !moduleName || !title) {
      return NextResponse.json(
        { error: "শ্রেণি, বিষয়, মডিউল ও শিরোনাম পূরণ করুন।" },
        { status: 400 },
      );
    }

    if (!isLessonSection(sectionValue)) {
      return NextResponse.json(
        { error: "স্টাডি নোট অথবা প্রশ্ন ব্যাংক নির্বাচন করুন।" },
        { status: 400 },
      );
    }

    const section: LessonSection = sectionValue;
    const isStudyNote = section === "study-note";
    if (
      (isStudyNote || subject === "বৃত্তি") &&
      !isStudySubsection(subject, studyCategory)
    ) {
      return NextResponse.json(
        { error: "বিষয় অনুযায়ী সঠিক স্টাডি সাব-সেকশন নির্বাচন করুন।" },
        { status: 400 },
      );
    }
    const studyChapter = isStudyNote || subject === "বৃত্তি"
      ? Number(studyChapterValue || DEFAULT_STUDY_CHAPTER)
      : null;
    if (isStudyNote) {
      const validClassOrChapter =
        studyChapter !== null &&
        (isSyllabusSubject(subject)
          ? studyChapter === ALL_STUDY_CLASSES ||
            SYLLABUS_CLASSES.includes(studyChapter)
          : isStudyChapter(studyChapter));
      if (!validClassOrChapter) {
        return NextResponse.json(
          {
            error: isSyllabusSubject(subject)
              ? "প্রথম শ্রেণি থেকে দ্বাদশ শ্রেণির মধ্যে একটি শ্রেণি নির্বাচন করুন।"
              : "অধ্যায় ১ থেকে ১৭-এর মধ্যে একটি অধ্যায় নির্বাচন করুন।",
          },
          { status: 400 },
        );
      }
    }
    if (!imageUrls || !inlineImages) {
      return NextResponse.json(
        { error: "ছবির URL বা কমপ্রেস করা ছবির তথ্য সঠিক নয়।" },
        { status: 400 },
      );
    }
    const parsedStudyContent = isStudyNote
      ? parseStudyContent(studyContentValue, subject, studyCategory)
      : {};
    if (!parsedStudyContent) {
      return NextResponse.json(
        { error: "সাব-সেকশন অনুযায়ী সব প্রয়োজনীয় তথ্য পূরণ করুন।" },
        { status: 400 },
      );
    }
    const studyContentBytes = isStudyNote
      ? Buffer.byteLength(JSON.stringify(parsedStudyContent), "utf8")
      : 0;
    const hasStructuredContent = Object.values(parsedStudyContent).some(
      (value) => value.trim(),
    );
    const validContent =
      isStudyNote
        ? contentBn ||
          contentEn ||
          imageUrls.length ||
          inlineImages.images.length ||
          hasStructuredContent
        : questionBank;
    if (!validContent) {
      return NextResponse.json(
        {
          error: isStudyNote
            ? "স্টাডি নোটের লেখা অথবা অন্তত একটি ছবি যোগ করুন।"
            : "প্রশ্ন ব্যাংকের প্রশ্ন যোগ করুন।",
        },
        { status: 400 },
      );
    }

    const textFields = isStudyNote ? [contentBn, contentEn] : [questionBank];
    const totalTextBytes = textFields.reduce(
      (total, value) => total + Buffer.byteLength(value, "utf8"),
      0,
    );
    if (
      textFields.some(
        (value) => Buffer.byteLength(value, "utf8") > LESSON_TEXT_MAX_BYTES,
      )
    ) {
      return NextResponse.json(
        { error: "প্রতিটি লেখা বা প্রশ্নব্যাংক ৫১২ KB-এর মধ্যে হতে হবে।" },
        { status: 400 },
      );
    }
    if (
      totalTextBytes + studyContentBytes + inlineImages.totalBytes >
      LESSON_FIRESTORE_CONTENT_MAX_BYTES
    ) {
      return NextResponse.json(
        { error: "ছবি সর্বোচ্চ ৭০০ KB এবং লেখা-ছবির মোট কনটেন্ট ৭৮০ KB-এর মধ্যে রাখুন।" },
        { status: 400 },
      );
    }

    if (isFreeValue !== "true" && isFreeValue !== "false") {
      return NextResponse.json(
        { error: "ফ্রি বা লক স্ট্যাটাস নির্বাচন করুন।" },
        { status: 400 },
      );
    }

    if (
      !isStudyNote &&
      (imageUrls.length > 0 || inlineImages.images.length > 0)
    ) {
      return NextResponse.json(
        { error: "ছবি শুধু স্টাডি নোটে যোগ করা যাবে।" },
        { status: 400 },
      );
    }
    if (imageUrls.length + inlineImages.images.length > LESSON_IMAGE_MAX_COUNT) {
      return NextResponse.json(
        { error: "সর্বোচ্চ ১০টি নোটের ছবি যোগ করা যাবে।" },
        { status: 400 },
      );
    }

    const now = new Date().toISOString();
    const lesson = {
      studentClass,
      subject,
      module: moduleName,
      title,
      section,
      contentBn: isStudyNote ? contentBn : "",
      contentEn: isStudyNote ? contentEn : "",
      questionBank: isStudyNote ? "" : questionBank,
      imageUrls: isStudyNote ? imageUrls : [],
      isFree: isFreeValue === "true",
      createdAt: now,
      updatedAt: now,
      ...(isStudyNote
        ? {
            studyCategory,
            studyChapter,
            studyContent: parsedStudyContent,
            noteImages: inlineImages.images,
            content: "",
          }
        : section === "question-bank"
          ? {
              studyCategory,
              studyChapter: null,
              studyContent: {},
              content: "",
            }
          : {}),
    };
    const imageMetadata = inlineImages.images.map(({ mimeType }) => ({
      mimeType,
      bytes: "",
    }));
    if (
      Buffer.byteLength(
        JSON.stringify({
          ...lesson,
          ...(isStudyNote ? { noteImages: imageMetadata } : {}),
        }),
        "utf8",
      ) +
        inlineImages.totalBytes +
        2048 >
      LESSON_FIRESTORE_DOCUMENT_MAX_BYTES
    ) {
      return NextResponse.json(
        { error: "Firestore document ৮০০ KB-এর মধ্যে রাখতে লেখা/ছবির আকার কমান।" },
        { status: 413 },
      );
    }

    const lessons = getFirebaseAdminFirestore().collection("lessons");
    let id: string;
    if (isUpdate) {
      if (!lessonId) {
        return NextResponse.json(
          { error: "সম্পাদনার জন্য Lesson ID প্রয়োজন।" },
          { status: 400 },
        );
      }

      const lessonRef = lessons.doc(lessonId);
      const existing = await lessonRef.get();
      if (!existing.exists) {
        return NextResponse.json(
          { error: "Lesson পাওয়া যায়নি।" },
          { status: 404 },
        );
      }
      const existingData = existing.data() || {};
      if (
        existingData.section === "question-bank" ||
        (typeof existingData.questionBank === "string" &&
          existingData.questionBank.trim())
      ) {
        return NextResponse.json(
          { error: "প্রশ্ন ব্যাংক সম্পাদনার জন্য উপলভ্য নয়।" },
          { status: 400 },
        );
      }

      await lessonRef.update({
        ...lesson,
        createdAt:
          typeof existingData.createdAt === "string"
            ? existingData.createdAt
            : now,
      });
      id = lessonId;
    } else {
      const doc = await lessons.add(lesson);
      id = doc.id;
    }

    return NextResponse.json(
      { id, section, studyCategory: isStudyNote ? studyCategory : undefined },
      { status: isUpdate ? 200 : 201 },
    );
  } catch (error) {
    console.error("Failed to create lesson:", error);
    return NextResponse.json(
      { error: "কনটেন্ট Firestore-এ সেভ করা যায়নি। Firebase configuration যাচাই করুন।" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  return saveLesson(req, false);
}

export async function PUT(req: Request) {
  return saveLesson(req, true);
}

export async function DELETE(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const body = await req.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json(
        { error: "Lesson ID প্রয়োজন।" },
        { status: 400 },
      );
    }

    const lessonRef = getFirebaseAdminFirestore().collection("lessons").doc(id);
    const snapshot = await lessonRef.get();
    if (!snapshot.exists) {
      return NextResponse.json(
        { error: "Lesson পাওয়া যায়নি।" },
        { status: 404 },
      );
    }

    const data = snapshot.data() || {};
    if (
      data.section === "question-bank" ||
      (typeof data.questionBank === "string" &&
        data.questionBank.trim())
    ) {
      return NextResponse.json(
        { error: "প্রশ্ন ব্যাংকের কনটেন্ট এই অপারেশনে পরিবর্তন করা যাবে না।" },
        { status: 400 },
      );
    }

    await lessonRef.delete();
    return NextResponse.json({ id, deleted: true });
  } catch (error) {
    console.error("Failed to delete study lesson:", error);
    return NextResponse.json(
      { error: "স্টাডি কনটেন্ট মুছে ফেলা যায়নি।" },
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

    const isFree = requestedIsFree;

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
