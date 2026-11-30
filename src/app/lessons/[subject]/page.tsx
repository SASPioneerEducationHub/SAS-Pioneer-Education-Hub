"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useStudent } from "@/app/components/StudentGate";

type Lesson = {
  id: string;
  module: string;
  title: string;
  content: string | null;
  contentBn: string | null;
  contentEn: string | null;
  questionBank: string | null;
  isFree: boolean;
  locked: boolean;
};

function isLesson(value: unknown): value is Lesson {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "module" in value &&
    typeof value.module === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "content" in value &&
    (typeof value.content === "string" || value.content === null) &&
    "contentBn" in value &&
    (typeof value.contentBn === "string" || value.contentBn === null) &&
    "contentEn" in value &&
    (typeof value.contentEn === "string" || value.contentEn === null) &&
    "questionBank" in value &&
    (typeof value.questionBank === "string" ||
      value.questionBank === null) &&
    "isFree" in value &&
    typeof value.isFree === "boolean" &&
    "locked" in value &&
    typeof value.locked === "boolean"
  );
}

type LessonResult = {
  key: string;
  loading: boolean;
  lessons: Lesson[];
  error: string;
};

export default function SubjectLessonsPage() {
  const { subject } = useParams<{ subject: string }>();
  const student = useStudent();
  const studentId = student?.id;
  const studentClass = student?.studentClass;
  const requestKey = `${subject}:${studentId}:${studentClass}`;
  const [result, setResult] = useState<LessonResult>({
    key: "",
    loading: true,
    lessons: [],
    error: "",
  });

  useEffect(() => {
    if (!studentId || !studentClass) return;

    const controller = new AbortController();
    const params = new URLSearchParams({
      subject,
      studentClass,
      studentId,
    });

    fetch(`/api/lessons?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const text = await response.text();
        if (!text.trim()) {
          throw new Error("পাঠগুলো লোড করা যায়নি। সার্ভার থেকে খালি response এসেছে।");
        }

        let data: unknown;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error("পাঠগুলো লোড করা যায়নি। সার্ভারের response সঠিক নয়।");
        }

        const payload =
          typeof data === "object" && data !== null
            ? (data as { error?: unknown; lessons?: unknown })
            : {};
        if (!response.ok) {
          throw new Error(
            typeof payload.error === "string"
              ? payload.error
              : "পাঠগুলো লোড করা যায়নি।",
          );
        }
        if (
          !Array.isArray(payload.lessons) ||
          !payload.lessons.every(isLesson)
        ) {
          throw new Error("পাঠগুলো লোড করা যায়নি। সার্ভারের response সঠিক নয়।");
        }
        return { lessons: payload.lessons };
      })
      .then((data) => {
        setResult({
          key: requestKey,
          loading: false,
          lessons: data.lessons,
          error: "",
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setResult({
          key: requestKey,
          loading: false,
          lessons: [],
          error:
            error instanceof Error
              ? error.message
              : "পাঠগুলো লোড করা যায়নি।",
        });
      });

    return () => controller.abort();
  }, [requestKey, studentClass, studentId, subject]);

  const loading = result.key !== requestKey || result.loading;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/#courses"
          className="text-sm font-semibold text-[#39705b] hover:underline"
        >
          ← সব বিষয়
        </Link>

        <header className="mt-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b66b3c]">
            {studentClass || "শ্রেণি"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[#163d35]">
            {subject} এর পাঠ
          </h1>
        </header>

        {loading ? (
          <p className="mt-8 rounded-2xl border bg-white p-6 text-sm text-slate-600">
            পাঠগুলো লোড হচ্ছে...
          </p>
        ) : result.error ? (
          <p
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
          >
            {result.error}
          </p>
        ) : result.lessons.length === 0 ? (
          <p className="mt-8 rounded-2xl border bg-white p-6 text-sm text-slate-600">
            এই বিষয় ও শ্রেণির জন্য এখনো কোনো lesson যোগ করা হয়নি।
          </p>
        ) : (
          <div className="mt-8 space-y-4">
            {result.lessons.map((lesson) => (
              <article
                key={lesson.id}
                className="rounded-2xl border border-[#e4e9e1] bg-white p-5 sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#b66b3c]">
                      {lesson.module}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-[#21443a]">
                      {lesson.title}
                    </h2>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      lesson.isFree
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {lesson.isFree ? "FREE" : "PREMIUM"}
                  </span>
                </div>

                {lesson.locked ? (
                  <p className="mt-4 rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                    🔒 এই পাঠটি খুলতে অ্যাডমিনের অনুমতি প্রয়োজন।
                  </p>
                ) : (
                  <div className="mt-4 space-y-5">
                    {lesson.contentBn && (
                      <section>
                        <h3 className="mb-1 text-sm font-semibold text-slate-800">
                          বাংলা
                        </h3>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                          {lesson.contentBn}
                        </p>
                      </section>
                    )}
                    {lesson.contentEn && (
                      <section>
                        <h3 className="mb-1 text-sm font-semibold text-slate-800">
                          English
                        </h3>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                          {lesson.contentEn}
                        </p>
                      </section>
                    )}
                    {lesson.content && (
                      <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                        {lesson.content}
                      </p>
                    )}
                    {lesson.questionBank && (
                      <section className="rounded-xl bg-slate-50 p-4">
                        <h3 className="mb-2 text-sm font-semibold text-slate-800">
                          প্রশ্নব্যাংক
                        </h3>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                          {lesson.questionBank}
                        </p>
                      </section>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
