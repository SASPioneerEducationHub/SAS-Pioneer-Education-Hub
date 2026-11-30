import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { getFirebaseAdminStorageBucket } from "@/lib/firebase-storage";
import {
  LESSON_IMAGE_MAX_BYTES,
  LESSON_IMAGE_MAX_COUNT,
  LESSON_IMAGES_MAX_TOTAL_BYTES,
  LESSON_TEXT_MAX_BYTES,
  type LessonSection,
} from "@/lib/lesson-content";

const imageTypes = {
  "image/jpeg": { extension: "jpg", signature: [0xff, 0xd8, 0xff] },
  "image/png": {
    extension: "png",
    signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  "image/webp": { extension: "webp", signature: [0x52, 0x49, 0x46, 0x46] },
} as const;
const FIRESTORE_TEXT_BUDGET_BYTES = 512 * 1024;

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

async function validateImage(file: File): Promise<Buffer | null> {
  const type = imageTypes[file.type as keyof typeof imageTypes];
  if (!type || file.size === 0 || file.size > LESSON_IMAGE_MAX_BYTES) {
    return null;
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!type.signature.every((byte, index) => bytes[index] === byte)) {
    return null;
  }
  if (
    file.type === "image/webp" &&
    (bytes.length < 12 ||
      bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) + 8 > bytes.length)
  ) {
    return null;
  }

  return bytes;
}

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

        return {
          id: doc.id,
          subject,
          module:
            typeof data.module === "string" ? data.module : "অন্যান্য",
          section:
            data.section === "study-note" || data.section === "question-bank"
              ? data.section
              : hasQuestionBank && !hasStudyNote
                ? "question-bank"
                : "study-note",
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
    const requestLength = Number(req.headers.get("content-length") || 0);
    if (requestLength > LESSON_IMAGES_MAX_TOTAL_BYTES + 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "আপলোডের মোট আকার ২৫ MB-এর মধ্যে হতে হবে।" },
        { status: 413 },
      );
    }

    let studentClass = "";
    let subject = "";
    let moduleName = "";
    let title = "";
    let sectionValue = "";
    let contentBn = "";
    let contentEn = "";
    let questionBank = "";
    let isFreeValue = "";
    let imageUrls: string[] | null = [];
    let imageFiles: File[] = [];

    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      const readText = (key: string) => {
        const value = form.get(key);
        return typeof value === "string" ? value.trim() : "";
      };

      studentClass = readText("studentClass");
      subject = readText("subject");
      moduleName = readText("module");
      title = readText("title");
      sectionValue = readText("section");
      contentBn = readText("contentBn");
      contentEn = readText("contentEn");
      questionBank = readText("questionBank");
      isFreeValue = readText("isFree");
      imageUrls = parseImageUrls(form.get("imageUrls"));
      const imageEntries = form.getAll("images");
      imageFiles = imageEntries.filter(
        (entry): entry is File => entry instanceof File,
      );
      if (imageEntries.length !== imageFiles.length) {
        return NextResponse.json(
          { error: "ছবির ফাইল সঠিকভাবে আপলোড করুন।" },
          { status: 400 },
        );
      }
    } else {
      const body = await req.json();
      studentClass =
        typeof body?.studentClass === "string" ? body.studentClass.trim() : "";
      subject = typeof body?.subject === "string" ? body.subject.trim() : "";
      moduleName =
        typeof body?.module === "string" ? body.module.trim() : "";
      title = typeof body?.title === "string" ? body.title.trim() : "";
      sectionValue =
        typeof body?.section === "string" ? body.section.trim() : "";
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
    const validContent =
      isStudyNote
        ? contentBn || contentEn || imageFiles.length > 0 || imageUrls?.length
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

    const textFields = isStudyNote
      ? [contentBn, contentEn]
      : [questionBank];
    if (
      textFields.some(
        (value) => Buffer.byteLength(value, "utf8") > LESSON_TEXT_MAX_BYTES,
      )
    ) {
      return NextResponse.json(
        { error: "প্রতিটি লেখা বা প্রশ্নব্যাংক ২ MB-এর মধ্যে হতে হবে।" },
        { status: 400 },
      );
    }

    if (isFreeValue !== "true" && isFreeValue !== "false") {
      return NextResponse.json(
        { error: "ফ্রি বা লক স্ট্যাটাস নির্বাচন করুন।" },
        { status: 400 },
      );
    }

    if (!imageUrls) {
      return NextResponse.json(
        { error: "ছবির URL অবশ্যই বৈধ HTTPS URL হতে হবে।" },
        { status: 400 },
      );
    }
    if (!isStudyNote && (imageFiles.length > 0 || imageUrls.length > 0)) {
      return NextResponse.json(
        { error: "ছবি শুধু স্টাডি নোটে যোগ করা যাবে।" },
        { status: 400 },
      );
    }
    if (
      imageFiles.length + imageUrls.length > LESSON_IMAGE_MAX_COUNT ||
      imageFiles.reduce((total, file) => total + file.size, 0) >
        LESSON_IMAGES_MAX_TOTAL_BYTES
    ) {
      return NextResponse.json(
        { error: "সর্বোচ্চ ১০টি ছবি এবং মোট ২০ MB পর্যন্ত যোগ করা যাবে।" },
        { status: 400 },
      );
    }

    const uploadFiles: { file: File; bytes: Buffer }[] = [];
    for (const file of imageFiles) {
      const bytes = await validateImage(file);
      if (!bytes) {
        return NextResponse.json(
          {
            error:
              "শুধু সঠিক JPG, PNG বা WEBP ছবি (প্রতিটি সর্বোচ্চ ৮ MB) আপলোড করুন।",
          },
          { status: 400 },
        );
      }
      uploadFiles.push({ file, bytes });
    }

    const now = new Date().toISOString();
    const lessonRef = getFirebaseAdminFirestore().collection("lessons").doc();
    const uploadedPaths: string[] = [];
    const storedImageUrls = [...imageUrls];
    const storedText = { contentBn: "", contentEn: "", questionBank: "" };
    const storedTextPaths = {
      contentBnStoragePath: "",
      contentEnStoragePath: "",
      questionBankStoragePath: "",
    };
    const textEntries = isStudyNote
      ? [
          {
            field: "contentBn",
            pathField: "contentBnStoragePath",
            content: contentBn,
          },
          {
            field: "contentEn",
            pathField: "contentEnStoragePath",
            content: contentEn,
          },
        ] as const
      : [
          {
            field: "questionBank",
            pathField: "questionBankStoragePath",
            content: questionBank,
          },
        ] as const;
    let remainingInlineBytes = FIRESTORE_TEXT_BUDGET_BYTES;
    const externalTextEntries: {
      path: string;
      content: string;
    }[] = [];

    for (const { field, pathField, content } of textEntries) {
      const byteLength = Buffer.byteLength(content, "utf8");
      if (!content) continue;

      if (byteLength <= remainingInlineBytes) {
        storedText[field] = content;
        remainingInlineBytes -= byteLength;
      } else {
        externalTextEntries.push({
          path: `lesson-text/${lessonRef.id}/${field}.txt`,
          content,
        });
        storedTextPaths[pathField] =
          `lesson-text/${lessonRef.id}/${field}.txt`;
      }
    }

    try {
      const bucket =
        uploadFiles.length > 0 || externalTextEntries.length > 0
          ? getFirebaseAdminStorageBucket()
          : null;
      if (bucket) {
        for (const { file, bytes } of uploadFiles) {
          const imageType = imageTypes[file.type as keyof typeof imageTypes];
          const safeName =
            file.name
              .replace(/[^\w.-]/g, "_")
              .replace(/\.[^.]*$/, "")
              .slice(0, 80) || "note";
          const objectPath =
            `study-notes/${lessonRef.id}/${randomUUID()}-${safeName}.${imageType.extension}`;
          const token = randomUUID();

          await bucket.file(objectPath).save(bytes, {
            resumable: false,
            metadata: {
              contentType: file.type,
              metadata: { firebaseStorageDownloadTokens: token },
            },
          });
          uploadedPaths.push(objectPath);

          const query = new URLSearchParams({ alt: "media", token });
          storedImageUrls.push(
            `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
              bucket.name,
            )}/o/${encodeURIComponent(objectPath)}?${query.toString()}`,
          );
        }

        for (const entry of externalTextEntries) {
          await bucket.file(entry.path).save(
            Buffer.from(entry.content, "utf8"),
            {
              resumable: false,
              metadata: { contentType: "text/plain; charset=utf-8" },
            },
          );
          uploadedPaths.push(entry.path);
        }
      }

      const lesson = {
        studentClass,
        subject,
        module: moduleName,
        title,
        section,
        ...storedText,
        ...storedTextPaths,
        imageUrls: isStudyNote ? storedImageUrls : [],
        isFree:
          subject.toLowerCase() !== "english" && isFreeValue === "true",
        createdAt: now,
        updatedAt: now,
      };
      await lessonRef.set(lesson);

      return NextResponse.json(
        { id: lessonRef.id, ...lesson },
        { status: 201 },
      );
    } catch (error) {
      if (uploadedPaths.length > 0) {
        const bucket = getFirebaseAdminStorageBucket();
        const cleanupResults = await Promise.allSettled(
          uploadedPaths.map((path) =>
            bucket.file(path).delete({ ignoreNotFound: true }),
          ),
        );
        cleanupResults.forEach((result, index) => {
          if (result.status === "rejected") {
            console.error(
              `Failed to clean up uploaded lesson file ${uploadedPaths[index]}:`,
              result.reason,
            );
          }
        });
      }
      throw error;
    }
  } catch (error) {
    console.error("Failed to create lesson:", error);
    const message =
      error instanceof Error &&
      error.message.includes("FIREBASE_STORAGE_BUCKET")
        ? "Firebase Storage চালু করতে .env.local-এ FIREBASE_STORAGE_BUCKET সেট করুন।"
        : "কনটেন্ট বা ফাইল সেভ করা যায়নি। Firebase/Firestore configuration যাচাই করুন।";
    return NextResponse.json(
      { error: message },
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
