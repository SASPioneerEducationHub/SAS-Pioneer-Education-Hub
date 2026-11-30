import { NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import {
  LESSON_FIRESTORE_CONTENT_MAX_BYTES,
  LESSON_FIRESTORE_DOCUMENT_MAX_BYTES,
  LESSON_IMAGE_MAX_BYTES,
  LESSON_IMAGE_MAX_COUNT,
  LESSON_IMAGES_MAX_TOTAL_BYTES,
  LESSON_REQUEST_MAX_BYTES,
  LESSON_TEXT_MAX_BYTES,
  type LessonSection,
} from "@/lib/lesson-content";

const imageTypes = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
} as const;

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

type ParsedInlineImages = {
  dataUrls: string[];
  encodedBytes: number;
};

function parseInlineImageDataUrls(value: unknown): ParsedInlineImages | null {
  let dataUrls: unknown = value;
  if (typeof value === "string") {
    try {
      dataUrls = JSON.parse(value);
    } catch {
      return null;
    }
  }

  if (dataUrls === null || dataUrls === undefined) {
    dataUrls = [];
  }
  if (!Array.isArray(dataUrls) || !dataUrls.every((url) => typeof url === "string")) {
    return null;
  }

  let imageBytes = 0;
  let encodedBytes = 0;
  for (const dataUrl of dataUrls) {
    if (Buffer.byteLength(dataUrl, "utf8") > LESSON_IMAGE_MAX_BYTES * 2) {
      return null;
    }
    const match =
      /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
        dataUrl,
      );
    if (!match) return null;

    const mimeType = `image/${match[1]}` as keyof typeof imageTypes;
    const bytes = Buffer.from(match[2], "base64");
    if (
      bytes.length === 0 ||
      bytes.length > LESSON_IMAGE_MAX_BYTES ||
      bytes.toString("base64") !== match[2] ||
      !imageTypes[mimeType].every((byte, index) => bytes[index] === byte)
    ) {
      return null;
    }
    if (
      mimeType === "image/webp" &&
      (bytes.length < 12 ||
        bytes.toString("ascii", 8, 12) !== "WEBP" ||
        bytes.readUInt32LE(4) + 8 > bytes.length)
    ) {
      return null;
    }

    imageBytes += bytes.length;
    encodedBytes += Buffer.byteLength(dataUrl, "utf8");
    if (imageBytes > LESSON_IMAGES_MAX_TOTAL_BYTES) return null;
  }

  return {
    dataUrls,
    encodedBytes,
  };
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
    if (requestLength > LESSON_REQUEST_MAX_BYTES) {
      return NextResponse.json(
        { error: "নোটের মোট কনটেন্ট Firestore সীমার মধ্যে রাখতে ছবি কমপ্রেস করুন।" },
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
    let inlineImages: ParsedInlineImages | null = {
      dataUrls: [],
      encodedBytes: 0,
    };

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
    if (!imageUrls || !inlineImages) {
      return NextResponse.json(
        { error: "ছবির URL বা কমপ্রেস করা ছবির তথ্য সঠিক নয়।" },
        { status: 400 },
      );
    }
    const validContent =
      isStudyNote
        ? contentBn || contentEn || imageUrls.length || inlineImages.dataUrls.length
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
      totalTextBytes + inlineImages.encodedBytes >
      LESSON_FIRESTORE_CONTENT_MAX_BYTES
    ) {
      return NextResponse.json(
        { error: "লেখা ও কমপ্রেস করা ছবির মোট আকার ৭০০ KB-এর মধ্যে রাখুন।" },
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
      (imageUrls.length > 0 || inlineImages.dataUrls.length > 0)
    ) {
      return NextResponse.json(
        { error: "ছবি শুধু স্টাডি নোটে যোগ করা যাবে।" },
        { status: 400 },
      );
    }
    if (imageUrls.length + inlineImages.dataUrls.length > LESSON_IMAGE_MAX_COUNT) {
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
      imageUrls: isStudyNote
        ? [...imageUrls, ...inlineImages.dataUrls]
        : [],
      isFree:
        subject.toLowerCase() !== "english" && isFreeValue === "true",
      createdAt: now,
      updatedAt: now,
    };
    if (
      Buffer.byteLength(JSON.stringify(lesson), "utf8") >
      LESSON_FIRESTORE_DOCUMENT_MAX_BYTES
    ) {
      return NextResponse.json(
        { error: "Firestore document ৯০০ KB-এর মধ্যে রাখতে লেখা/ছবির আকার কমান।" },
        { status: 413 },
      );
    }

    const doc = await getFirebaseAdminFirestore()
      .collection("lessons")
      .add(lesson);

    return NextResponse.json({ id: doc.id, ...lesson }, { status: 201 });
  } catch (error) {
    console.error("Failed to create lesson:", error);
    return NextResponse.json(
      { error: "কনটেন্ট Firestore-এ সেভ করা যায়নি। Firebase configuration যাচাই করুন।" },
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
