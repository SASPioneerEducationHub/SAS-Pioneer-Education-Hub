"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStudent } from "@/app/components/StudentGate";

type LiveClass = {
  grade: number;
  isLive: boolean;
  isFree: boolean;
  locked: boolean;
  meetLink: string;
  subject: string;
  topic: string;
  scheduleText: string;
};

const GRADE_LABELS = [
  "প্রথম",
  "দ্বিতীয়",
  "তৃতীয়",
  "চতুর্থ",
  "পঞ্চম",
  "ষষ্ঠ",
  "সপ্তম",
  "অষ্টম",
  "নবম",
  "দশম",
  "একাদশ",
  "দ্বাদশ",
];

export default function LivePage() {
  const student = useStudent();
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>(
    GRADE_LABELS.map((_, index) => ({
      grade: index + 1,
      isLive: false,
      isFree: true,
      locked: false,
      meetLink: "",
      subject: "",
      topic: "",
      scheduleText: "",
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

    fetch(`/api/live?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "লাইভ ক্লাস লোড করা যায়নি।");
        }
        if (!Array.isArray(data.liveClasses)) {
          throw new Error("লাইভ ক্লাসের ডেটা সঠিক নয়।");
        }
        setLiveClasses(data.liveClasses);
        setError("");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "লাইভ ক্লাস লোড করা যায়নি।",
        );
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
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-600">
              Google Meet লাইভ ক্লাস
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              লাইভ ক্লাস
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
            লাইভ ক্লাসের তথ্য লোড হচ্ছে...
          </p>
        ) : error ? (
          <p
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
          >
            {error}
          </p>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {liveClasses.map((liveClass) => (
              <article
                key={liveClass.grade}
                className={`rounded-3xl border p-5 ${
                  liveClass.isLive
                    ? "border-red-200 bg-white shadow-lg shadow-red-100/50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-slate-900">
                    {GRADE_LABELS[liveClass.grade - 1]} শ্রেণি
                  </h2>
                  {liveClass.isLive && (
                    <span className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          liveClass.isFree
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {liveClass.isFree ? "FREE" : "LOCKED / PREMIUM"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
                        <span className="size-2 animate-pulse rounded-full bg-white" />
                        LIVE
                      </span>
                    </span>
                  )}
                </div>

                {liveClass.isLive ? (
                  <div className="mt-5">
                    {liveClass.subject && (
                      <p className="text-sm font-semibold text-[#39705b]">
                        {liveClass.subject}
                      </p>
                    )}
                    {liveClass.topic && (
                      <p className="mt-1 text-sm text-slate-600">
                        {liveClass.topic}
                      </p>
                    )}
                    {liveClass.scheduleText && (
                      <p className="mt-2 text-xs text-slate-500">
                        সময়: {liveClass.scheduleText}
                      </p>
                    )}
                    {liveClass.locked ? (
                      <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                        🔒 এই লাইভ ক্লাস অ্যাডমিনের অনুমোদিত শিক্ষার্থী ছাড়া Locked।
                      </p>
                    ) : liveClass.meetLink ? (
                      <a
                        href={liveClass.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 flex w-full items-center justify-center rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700"
                      >
                        Google Meet-এ যোগ দিন →
                      </a>
                    ) : (
                      <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                        Meet লিংক এখনো সেট করা হয়নি।
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mt-5">
                    <p className="text-sm font-semibold text-slate-600">
                      এখন লাইভ নেই
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      {liveClass.scheduleText
                        ? `নির্ধারিত সময়: ${liveClass.scheduleText}`
                        : "পরবর্তীতে নির্ধারিত হবে"}
                    </p>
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
