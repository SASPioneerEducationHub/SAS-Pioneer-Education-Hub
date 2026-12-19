import { NextResponse } from "next/server";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { getTextbookChapter } from "@/lib/textbooks";

export async function GET(request: Request) {
  const { pathname, searchParams } = new URL(request.url);
  const encodedKey = pathname.split("/").pop() || "";
  let chapterKey = "";
  try {
    chapterKey = decodeURIComponent(encodedKey);
  } catch {
    return NextResponse.json({ error: "অধ্যায়টি পাওয়া যায়নি।" }, { status: 404 });
  }
  const chapter = getTextbookChapter(chapterKey);
  if (!chapter) {
    return NextResponse.json({ error: "অধ্যায়টি পাওয়া যায়নি।" }, { status: 404 });
  }
  if (!chapter.remoteUrl) {
    return NextResponse.json(
      { error: "এই অধ্যায়ের ডিজিটাল লেখা এখনো যোগ করা হয়নি।", fallbackUrl: chapter.fallbackUrl },
      { status: 404 },
    );
  }

  try {
    const studentId = searchParams.get("studentId")?.trim() || "";
    const studentClass = searchParams.get("studentClass")?.trim() || "";
    if (!studentId || !studentClass || studentClass !== chapter.classLevel) {
      return NextResponse.json({ error: "এই অধ্যায়টি আপনার শ্রেণির জন্য নয়।" }, { status: 403 });
    }
    const studentSnapshot = await getFirebaseAdminFirestore()
      .collection("students")
      .doc(studentId)
      .get();
    if (!studentSnapshot.exists || studentSnapshot.data()?.studentClass !== studentClass) {
      return NextResponse.json({ error: "শিক্ষার্থী সেশন যাচাই করা যায়নি।" }, { status: 401 });
    }

    const response = await fetch(chapter.remoteUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return NextResponse.json(
        { error: "অধ্যায়ের লেখা এখন পাওয়া যাচ্ছে না।", fallbackUrl: chapter.fallbackUrl },
        { status: 502 },
      );
    }

    const body: unknown = await response.json();
    const content =
      typeof body === "string"
        ? body
        : typeof body === "object" && body !== null && "content" in body &&
            typeof body.content === "string"
          ? body.content
          : "";
    if (!content.trim()) {
      return NextResponse.json(
        { error: "অধ্যায়ের লেখা এখন পাওয়া যাচ্ছে না।", fallbackUrl: chapter.fallbackUrl },
        { status: 502 },
      );
    }
    return NextResponse.json({
      chapterKey: chapter.chapterKey,
      classLevel: chapter.classLevel,
      subject: chapter.subject,
      title: chapter.title,
      content,
      version: chapter.version,
    });
  } catch (error) {
    console.error("Failed to fetch textbook chapter:", error);
    return NextResponse.json(
      { error: "অধ্যায়ের লেখা লোড করা যায়নি।", fallbackUrl: chapter.fallbackUrl },
      { status: 502 },
    );
  }
}
