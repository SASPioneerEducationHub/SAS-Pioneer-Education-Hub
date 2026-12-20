import { createHash } from "node:crypto";
import type { DocumentReference } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

const QUOTA_MESSAGE =
  "আজকের ফ্রি প্রশ্নসীমা শেষ হয়েছে; আগামীকাল আবার চেষ্টা করুন বা প্রতিষ্ঠানের সাথে যোগাযোগ করুন।";

function dhakaDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getLimits(config: Record<string, unknown> | undefined) {
  const configuredFree = Number(config?.freeDailyLimit);
  const configuredPremium = Number(config?.premiumDailyLimit);
  return {
    free: Number.isFinite(configuredFree)
      ? Math.min(5, Math.max(2, Math.floor(configuredFree)))
      : 5,
    premium: Number.isFinite(configuredPremium) && configuredPremium >= 1
      ? Math.floor(configuredPremium)
      : 100,
  };
}

export async function POST(request: Request) {
  let reservedUsageRef: DocumentReference | null = null;
  let reserved = false;

  try {
    const body = await request.json();
    const studentId = typeof body?.studentId === "string" ? body.studentId.trim() : "";
    const studentClass = typeof body?.studentClass === "string" ? body.studentClass.trim() : "";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const lessonTitle = typeof body?.lessonTitle === "string" ? body.lessonTitle.trim() : "";
    const question = typeof body?.question === "string" ? body.question.trim() : "";

    if (!studentId || !studentClass || !question || question.length > 2000) {
      return NextResponse.json(
        { error: "শ্রেণি, প্রশ্ন ও শিক্ষার্থী সেশন দিন। প্রশ্নটি ২০০০ অক্ষরের মধ্যে রাখুন।" },
        { status: 400 },
      );
    }

    const db = getFirebaseAdminFirestore();
    const studentSnapshot = await db.collection("students").doc(studentId).get();
    const student = studentSnapshot.data();
    if (!studentSnapshot.exists || !student || student.studentClass !== studentClass) {
      return NextResponse.json({ error: "শিক্ষার্থী সেশন যাচাই করা যায়নি।" });
    }

    const role = student.role === "premium" ? "premium" : "free";
    const configSnapshot = await db.collection("config").doc("aiLimits").get();
    const limits = getLimits(configSnapshot.data());
    const dailyLimit = role === "premium" ? limits.premium : limits.free;
    const dayKey = dhakaDateKey();
    const userKey = createHash("sha256").update(studentId).digest("hex");
    const usageRef = db.collection("studentAiUsage").doc(`${userKey}_${dayKey}`);
    const questionKey = createHash("sha256")
      .update([studentClass, subject, lessonTitle, question].join("\n").toLocaleLowerCase("bn"))
      .digest("hex");
    const answerRef = db.collection("aiAnswerCache").doc(questionKey);
    const cachedAnswer = await answerRef.get();

    if (cachedAnswer.exists) {
      const cached = cachedAnswer.data();
      if (typeof cached?.answer === "string") {
        const usageSnapshot = await usageRef.get();
        return NextResponse.json({
          answer: cached.answer,
          cached: true,
          remaining: Math.max(0, dailyLimit - Number(usageSnapshot.data()?.count || 0)),
        });
      }
    }

    const reservation = await db.runTransaction(async (transaction) => {
      const usageSnapshot = await transaction.get(usageRef);
      const count = Number(usageSnapshot.data()?.count || 0);
      if (count >= dailyLimit) return false;
      transaction.set(
        usageRef,
        { count: count + 1, studentId, dayKey, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      return true;
    });
    if (!reservation) {
      return NextResponse.json({ error: QUOTA_MESSAGE, quotaReached: true }, { status: 429 });
    }
    reservedUsageRef = usageRef;
    reserved = true;
    const releaseReservation = async () => {
      if (!reserved || !reservedUsageRef) return;
      await db.runTransaction(async (transaction) => {
        const usage = await transaction.get(reservedUsageRef!);
        const count = Number(usage.data()?.count || 0);
        if (count > 0) transaction.update(reservedUsageRef!, { count: count - 1 });
      });
      reserved = false;
    };

    const apiKey = process.env.AI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();
    const model = process.env.AI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const googleModel = model.replace(/^models\//i, "");
    const configuredApiUrl =
      process.env.AI_API_URL?.trim() ||
      `https://generativelanguage.googleapis.com/v1beta/models/${googleModel}:generateContent`;

    if (!configuredApiUrl || !apiKey || !model) {
      await releaseReservation();
      return NextResponse.json(
        { error: "AI সেবা এখনো সার্ভারে কনফিগার করা হয়নি। পরে আবার চেষ্টা করুন।" },
        { status: 503 },
      );
    }

    const providerUrl = new URL(configuredApiUrl);
    const googleGenerateContent =
      providerUrl.hostname === "generativelanguage.googleapis.com" &&
      !providerUrl.pathname.includes("/openai/");
    if (googleGenerateContent) {
      let pathname = providerUrl.pathname.replace(/\/+$/, "");
      if (!pathname.includes(":generateContent")) {
        if (pathname.endsWith("/models")) {
          pathname += `/${googleModel}:generateContent`;
        } else if (/\/models\/[^/]+$/.test(pathname)) {
          pathname += ":generateContent";
        } else if (/\/v\d+(?:alpha|beta)?$/.test(pathname)) {
          pathname += `/models/${googleModel}:generateContent`;
        } else {
          pathname = `${pathname || "/v1beta"}/models/${googleModel}:generateContent`;
        }
      }
      providerUrl.pathname = pathname;
      if (providerUrl.searchParams.has("key")) {
        providerUrl.searchParams.set("key", apiKey);
      }
    }

    const systemPrompt =
      "তুমি বাংলাদেশের প্রাথমিক ও স্কুল শিক্ষার্থীদের সহায়ক পড়াশোনার সঙ্গী। সংক্ষিপ্ত, নির্ভুল, বয়স-উপযোগী বাংলায় উত্তর দাও। কঠিন বিষয় সহজ উদাহরণে বোঝাও। প্রশ্নটি পড়াশোনার বাইরে, অনুপযুক্ত বা ক্ষতিকর হলে বিনয়ের সঙ্গে তা এড়িয়ে পড়াশোনার বিষয়ে ফিরিয়ে আনো। শিক্ষার্থীর শ্রেণি, বিষয় ও পাঠের প্রেক্ষাপট মানো।";
    const userPrompt = `শ্রেণি: ${studentClass}\nবিষয়: ${subject || "উল্লেখ নেই"}\nপাঠ: ${lessonTitle || "উল্লেখ নেই"}\nপ্রশ্ন: ${question}`;
    const response = await fetch(providerUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(googleGenerateContent
          ? { "x-goog-api-key": apiKey }
          : { Authorization: `Bearer ${apiKey}` }),
      },
      body: JSON.stringify(
        googleGenerateContent
          ? {
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: userPrompt }] }],
              generationConfig: { temperature: 0.4 },
            }
          : {
              model,
              temperature: 0.4,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt },
              ],
            },
      ),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    const responseBody = await response.text();
    if (response.status === 429) {
      console.error("Study agent provider returned an error:", {
        status: response.status,
        statusText: response.statusText,
        body: responseBody,
      });
      await releaseReservation();
      return NextResponse.json({ error: QUOTA_MESSAGE, quotaReached: true }, { status: 429 });
    }
    if (!response.ok) {
      console.error("Study agent provider returned an error:", {
        status: response.status,
        statusText: response.statusText,
        body: responseBody,
      });
      await releaseReservation();
      return NextResponse.json(
        { error: "উত্তর তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।" },
        { status: 502 },
      );
    }

    let result: unknown;
    try {
      result = JSON.parse(responseBody);
    } catch (parseError) {
      console.error("Study agent provider returned invalid JSON:", parseError);
      await releaseReservation();
      return NextResponse.json(
        { error: "উত্তর তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।" },
        { status: 502 },
      );
    }

    const resultObject =
      typeof result === "object" && result !== null ? result : null;
    let content = "";
    if (googleGenerateContent && resultObject && "candidates" in resultObject) {
      const candidates = Array.isArray(resultObject.candidates)
        ? resultObject.candidates
        : [];
      const firstCandidate: unknown = candidates[0];
      const candidateContent =
        typeof firstCandidate === "object" &&
        firstCandidate !== null &&
        "content" in firstCandidate
          ? firstCandidate.content
          : null;
      const parts =
        typeof candidateContent === "object" &&
        candidateContent !== null &&
        "parts" in candidateContent &&
        Array.isArray(candidateContent.parts)
          ? candidateContent.parts
          : [];
      content = parts
        .map((part: unknown) =>
          typeof part === "object" &&
          part !== null &&
          "text" in part &&
          typeof part.text === "string"
            ? part.text
            : "",
        )
        .join("");
    } else if (resultObject && "choices" in resultObject) {
      const choices = Array.isArray(resultObject.choices) ? resultObject.choices : [];
      const firstChoice: unknown = choices[0];
      const message =
        typeof firstChoice === "object" && firstChoice !== null && "message" in firstChoice
          ? firstChoice.message
          : null;
      content =
        typeof message === "object" &&
        message !== null &&
        "content" in message &&
        typeof message.content === "string"
          ? message.content
          : "";
    }
    const answer = content.trim();
    if (!answer) {
      console.error("Study agent provider returned an empty or unsupported response.");
      await releaseReservation();
      return NextResponse.json(
        { error: "উত্তর তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।" },
        { status: 502 },
      );
    }

    await answerRef.set({
      answer,
      classLevel: studentClass,
      subject,
      lessonTitle,
      createdAt: new Date().toISOString(),
    });
    reserved = false;
    const usageSnapshot = await usageRef.get();
    return NextResponse.json({
      answer,
      cached: false,
      remaining: Math.max(0, dailyLimit - Number(usageSnapshot.data()?.count || 0)),
    });
  } catch (error) {
    console.error("Study agent request failed:", error);
    if (reserved && reservedUsageRef) {
      try {
        await getFirebaseAdminFirestore().runTransaction(async (transaction) => {
          const usage = await transaction.get(reservedUsageRef!);
          const count = Number(usage.data()?.count || 0);
          if (count > 0) transaction.update(reservedUsageRef!, { count: count - 1 });
        });
        reserved = false;
      } catch (quotaError) {
        console.error("Failed to release unused AI quota reservation:", quotaError);
      }
    }
    return NextResponse.json(
      { error: "AI সেবায় সাময়িক সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।" },
      { status: 500 },
    );
  }
}
