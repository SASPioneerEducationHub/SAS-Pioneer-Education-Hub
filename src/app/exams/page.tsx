"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStudent } from "@/app/components/StudentGate";
import { EXAM_SUBJECTS, SYLLABUS_CLASSES, getBanglaOrdinal } from "@/lib/study-subsections";

type ExamSubject = {
  subject: string;
  isLive: boolean;
  isFree: boolean;
  locked: boolean;
  meetLink: string;
  scheduleText: string;
  title: string;
  expiresAt: string | null;
  isResultPublished: boolean;
  resultLink: string;
  resultText: string;
};

type ExamGrade = {
  grade: number;
  subjects: ExamSubject[];
};

export default function ExamsPage() {
  const student = useStudent();
  const [grades, setGrades] = useState<ExamGrade[]>(
    SYLLABUS_CLASSES.map((grade) => ({
      grade,
      subjects: EXAM_SUBJECTS.map((subject) => ({
        subject,
        isLive: false,
        isFree: true,
        locked: false,
        meetLink: "",
        scheduleText: "",
        title: "",
        expiresAt: null,
        isResultPublished: false,
        resultLink: "",
        resultText: "",
      })),
    })),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!student) return;

    const controller = new AbortController();
    const params = new URLSearchParams({
      studentId: student.id,
      studentClass: student.studentClass,
    });

    fetch(`/api/exams?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "পরীক্ষার তথ্য লোড করা যায়নি।");
        }
        if (!Array.isArray(data.grades)) {
          throw new Error("পরীক্ষার ডেটা সঠিক নয়।");
        }
        setGrades(data.grades);
        setError("");
      })
      .catch((caught) => {
        if (!controller.signal.aborted) {
          setError(
            caught instanceof Error
              ? caught.message
              : "পরীক্ষার তথ্য লোড করা যায়নি।",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [student]);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a33d3d]">
              প্রথম–দ্বাদশ শ্রেণির পরীক্ষা
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              আমার পরীক্ষাসমূহ
            </h1>
          </div>
          <Link
            href="/"
            className="rounded-full border border-[#bdd5c7] bg-white px-5 py-3 text-sm font-semibold text-[#39705b]"
          >
            ← হোম
          </Link>
        </div>

        {loading ? (
          <p className="mt-8 rounded-2xl border bg-white p-6 text-sm text-slate-600">
            পরীক্ষার তথ্য লোড হচ্ছে...
          </p>
        ) : error ? (
          <p
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
          >
            {error}
          </p>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {grades.map((examGrade) => (
              <article
                key={examGrade.grade}
                className="rounded-3xl border border-[#e4e9e1] bg-white p-5"
              >
                <h2 className="text-xl font-bold text-[#163d35]">
                  {getBanglaOrdinal(examGrade.grade)} শ্রেণি
                </h2>
                <div className="mt-4 space-y-3">
                  {examGrade.subjects.map((exam) => (
                    <div
                      key={exam.subject}
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {exam.subject}
                          </p>
                          {exam.title && (
                            <p className="mt-1 text-xs text-slate-500">
                              {exam.title}
                            </p>
                          )}
                        </div>
                        {exam.isLive && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
                            <span className="size-2 animate-pulse rounded-full bg-white" />
                            LIVE
                          </span>
                        )}
                      </div>

                      {exam.isLive ? (
                        <div className="mt-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              exam.isFree
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {exam.isFree ? "FREE" : "LOCKED / PREMIUM"}
                          </span>
                          {exam.scheduleText && (
                            <p className="mt-2 text-xs text-slate-500">
                              সময়: {exam.scheduleText}
                            </p>
                          )}
                          {exam.locked ? (
                            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                              🔒 অ্যাডমিন অনুমোদিত শিক্ষার্থী ছাড়া Locked।
                            </p>
                          ) : exam.meetLink ? (
                            <a
                              href={exam.meetLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-3 flex items-center justify-center rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white"
                            >
                              Google Meet-এ পরীক্ষা দিন →
                            </a>
                          ) : (
                            <p className="mt-3 text-xs text-red-700">
                              Meet লিংক এখনো সেট করা হয়নি।
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-3 text-sm font-semibold text-slate-500">
                          এখন লাইভ নেই
                        </p>
                      )}

                      {exam.isResultPublished && (
                        <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3">
                          <p className="text-xs font-bold text-green-800">
                            ফলাফল প্রকাশিত
                          </p>
                          {exam.resultText && (
                            <p className="mt-1 whitespace-pre-wrap text-sm text-green-900">
                              {exam.resultText}
                            </p>
                          )}
                          {exam.resultLink && (
                            <a
                              href={exam.resultLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white"
                            >
                              ফলাফল দেখুন →
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
