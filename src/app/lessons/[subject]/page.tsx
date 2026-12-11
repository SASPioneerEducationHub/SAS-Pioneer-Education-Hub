"use client";

import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useStudent } from "@/app/components/StudentGate";
import {
  DEFAULT_STUDY_CHAPTER,
  ALL_STUDY_CLASSES,
  STUDY_CHAPTERS,
  SYLLABUS_CLASSES,
  getBanglaOrdinal,
  getSubjectLabel,
  getStudySubsection,
  getStudySubsections,
  isPrimaryEducationMedalSubject,
  isSyllabusSubject,
  isStudyChapter,
  type StudySubsectionDefinition,
} from "@/lib/study-subsections";

type LessonAccessSpace = "free" | "premium";

function decodeRouteSubject(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function subjectName(subject: string): string {
  return getSubjectLabel(subject);
}

type Lesson = {
  id: string;
  section: "study-note" | "question-bank";
  studyChapter: number | null;
  studyCategory: string | null;
  studyContent: Record<string, string> | null;
  module: string;
  title: string;
  content: string | null;
  contentBn: string | null;
  contentEn: string | null;
  questionBank: string | null;
  noteImageUrls: string[];
  isFree: boolean;
  locked: boolean;
};

function isLesson(value: unknown): value is Lesson {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "section" in value &&
    (value.section === "study-note" ||
      value.section === "question-bank") &&
    "studyChapter" in value &&
    (typeof value.studyChapter === "number" || value.studyChapter === null) &&
    "studyCategory" in value &&
    (typeof value.studyCategory === "string" || value.studyCategory === null) &&
    "studyContent" in value &&
    (value.studyContent === null ||
      (typeof value.studyContent === "object" &&
        value.studyContent !== null &&
        !Array.isArray(value.studyContent) &&
        Object.values(value.studyContent).every(
          (entry) => typeof entry === "string",
        ))) &&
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
    "noteImageUrls" in value &&
    Array.isArray(value.noteImageUrls) &&
    value.noteImageUrls.every((url) => typeof url === "string") &&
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
  const { subject: routeSubject } = useParams<{ subject: string }>();
  const subject = decodeRouteSubject(routeSubject);
  const isNoticeSubject = subject === "নোটিশ";
  const isPrimaryEducationMedal = isPrimaryEducationMedalSubject(subject);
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
  const [activeSection, setActiveSection] =
    useState<Lesson["section"]>("study-note");
  const [activeAccessSpace, setActiveAccessSpace] =
    useState<LessonAccessSpace>("free");
  const [studyTab, setStudyTab] = useState({
    subject,
    subsection: getStudySubsections(subject)[0]?.id || "mcq",
  });
  const [chapterTab, setChapterTab] = useState<{
    scope: string;
    chapter: number | "all";
  }>({ scope: "", chapter: DEFAULT_STUDY_CHAPTER });
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(
    null,
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [readingPaused, setReadingPaused] = useState(false);

  useEffect(() => {
    const preventDefault = (event: Event) => event.preventDefault();
    const preventProtectedKeys = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const isScreenshotShortcut =
        event.key === "PrintScreen" ||
        event.key === "Snapshot" ||
        ((event.ctrlKey || event.metaKey) && event.shiftKey &&
          ["3", "4", "5", "s", "$", "%"].includes(key)) ||
        (event.metaKey && ["3", "4", "5"].includes(key)) ||
        (event.shiftKey && event.metaKey) ||
        (event.ctrlKey && event.shiftKey && key === "s");
      if (
        event.key === "F12" ||
        isScreenshotShortcut ||
        ((event.ctrlKey || event.metaKey) &&
          ["a", "c", "v", "u", "s", "p", "x"].includes(key))
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (isScreenshotShortcut) setReadingPaused(true);
      }
    };
    const handleVisibilityChange = () => {
      setReadingPaused(document.hidden);
    };
    const handleBlur = () => setReadingPaused(true);
    const handleFocus = () => setReadingPaused(false);
    const handleBeforePrint = (event: Event) => event.preventDefault();
    const handleClipboard = (event: Event) => {
      event.preventDefault();
      if (event instanceof ClipboardEvent && event.clipboardData) {
        event.clipboardData.clearData();
      }
    };

    document.addEventListener("copy", preventDefault);
    document.addEventListener("cut", preventDefault);
    document.addEventListener("paste", preventDefault);
    document.addEventListener("contextmenu", preventDefault);
    document.addEventListener("dragstart", preventDefault);
    document.addEventListener("selectstart", preventDefault);
    document.addEventListener("keydown", preventProtectedKeys);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("copy", handleClipboard);

    return () => {
      document.removeEventListener("copy", preventDefault);
      document.removeEventListener("cut", preventDefault);
      document.removeEventListener("paste", preventDefault);
      document.removeEventListener("contextmenu", preventDefault);
      document.removeEventListener("dragstart", preventDefault);
      document.removeEventListener("selectstart", preventDefault);
      document.removeEventListener("keydown", preventProtectedKeys);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("copy", handleClipboard);
    };
  }, []);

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
  const activeStudySubsection =
    studyTab.subject === subject
      ? studyTab.subsection
      : getStudySubsections(subject)[0]?.id || "mcq";
  const studyScope = `${subject}:${activeStudySubsection}`;
  const selectedStudyChapter =
    chapterTab.scope === studyScope
      ? chapterTab.chapter
      : DEFAULT_STUDY_CHAPTER;
  const studySubsections: StudySubsectionDefinition[] = [
    ...getStudySubsections(subject),
    ...(!isNoticeSubject &&
    result.lessons.some(
      (lesson) =>
        lesson.section === "study-note" && lesson.studyCategory === "legacy",
    )
      ? [{ id: "legacy", label: "পুরোনো নোট", fields: [] }]
      : []),
  ];
  const lessonsInCurrentSection = result.lessons.filter((lesson) => {
    if (lesson.section !== activeSection) return false;
    if (isPrimaryEducationMedal) {
      return lesson.studyCategory === activeStudySubsection;
    }
    if (subject === "বৃত্তি") {
      return lesson.studyCategory === activeStudySubsection;
    }
    return (
      activeSection === "question-bank" ||
      (lesson.studyCategory === activeStudySubsection &&
        (selectedStudyChapter === "all" ||
          lesson.studyChapter === ALL_STUDY_CLASSES ||
          lesson.studyChapter === selectedStudyChapter))
    );
  });
  const visibleLessons = lessonsInCurrentSection.filter((lesson) =>
    activeAccessSpace === "free" ? lesson.isFree : !lesson.isFree,
  );
  const sortedVisibleLessons = [...visibleLessons].sort((first, second) =>
    `${first.title} ${first.module}`.localeCompare(
      `${second.title} ${second.module}`,
      "bn",
    ),
  );
  const freeLessonCount = lessonsInCurrentSection.filter(
    (lesson) => lesson.isFree,
  ).length;
  const premiumLessonCount = lessonsInCurrentSection.length - freeLessonCount;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-10">
      {readingPaused && (
        <div
          role="alert"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 px-6 text-center"
        >
          <div className="rounded-2xl border border-white/20 bg-slate-900 px-6 py-5 text-white shadow-2xl">
            <p className="text-lg font-bold">পাঠের অংশটুকু সাময়িকভাবে আড়াল করা হয়েছে</p>
            <button
              type="button"
              onClick={() => setReadingPaused(false)}
              className="mt-4 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950"
            >
              আবার পড়া শুরু করুন
            </button>
          </div>
        </div>
      )}
      <div className="protected-reading mx-auto max-w-4xl">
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
            {subjectName(subject)} এর পাঠ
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
        ) : (
          <>
            {!isNoticeSubject && (
              <div
                role="tablist"
                aria-label="সাবজেক্টের সেকশন"
                className="mt-8 grid grid-cols-2 gap-3"
              >
                {(
                  [
                    {
                      section: "study-note",
                      icon: "📖",
                      label: "স্টাডি নোট",
                      count: result.lessons.filter(
                        (lesson) => lesson.section === "study-note",
                      ).length,
                    },
                    {
                      section: "question-bank",
                      icon: "❓",
                      label: "প্রশ্ন ব্যাংক",
                      count: result.lessons.filter(
                        (lesson) => lesson.section === "question-bank",
                      ).length,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.section}
                    type="button"
                    role="tab"
                    aria-selected={activeSection === tab.section}
                    onClick={() => {
                      setSelectedLessonId(null);
                      setActiveSection(tab.section);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-semibold transition ${
                      activeSection === tab.section
                        ? "border-[#163d35] bg-[#163d35] text-white"
                        : "border-[#e4e9e1] bg-white text-slate-700 hover:border-[#39705b]"
                    }`}
                  >
                    <span aria-hidden="true">{tab.icon}</span>
                    {tab.label}
                    <span className="text-xs opacity-75">({tab.count})</span>
                  </button>
                ))}
              </div>
            )}

            {(isNoticeSubject ||
              activeSection === "study-note" ||
              (subject === "বৃত্তি" &&
                activeSection === "question-bank")) && (
              <div
                role="tablist"
                aria-label={isNoticeSubject ? "নোটিশের শিক্ষা-পর্যায়" : "স্টাডি নোটের সাব-সেকশন"}
                className={`${isNoticeSubject ? "mt-8" : "mt-4"} flex gap-2 overflow-x-auto pb-2`}
              >
                {studySubsections.map((subsection) => (
                  <button
                    key={subsection.id}
                    type="button"
                    role="tab"
                    aria-selected={activeStudySubsection === subsection.id}
                    onClick={() => {
                      setSelectedLessonId(null);
                      setStudyTab({ subject, subsection: subsection.id });
                    }}
                    className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      activeStudySubsection === subsection.id
                        ? "border-[#163d35] bg-[#163d35] text-white"
                        : "border-[#e4e9e1] bg-white text-slate-700 hover:border-[#39705b]"
                    }`}
                  >
                    {subsection.label}
                    <span className="ml-2 text-xs opacity-75">
                      (
                      {
                        result.lessons.filter(
                          (lesson) =>
                            lesson.section === "study-note" &&
                            lesson.studyCategory === subsection.id,
                        ).length
                      }
                      )
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!isNoticeSubject &&
              !isPrimaryEducationMedal &&
              activeSection === "study-note" && (
              <div className="mt-4 max-w-sm">
                <label
                  htmlFor="study-chapter"
                  className="mb-1 block text-sm font-semibold text-slate-700"
                >
                  {isSyllabusSubject(subject) ? "শ্রেণি" : "অধ্যায়"}
                </label>
                <select
                  id="study-chapter"
                  value={
                    selectedStudyChapter === "all"
                      ? "all"
                      : selectedStudyChapter
                  }
                  onChange={(event) => {
                    const value =
                      event.target.value === "all"
                        ? "all"
                        : Number(event.target.value);
                    setSelectedLessonId(null);
                    setChapterTab({
                      scope: studyScope,
                      chapter:
                        value === "all" || isStudyChapter(value)
                          ? value
                          : DEFAULT_STUDY_CHAPTER,
                    });
                  }}
                  className="w-full rounded-lg border border-[#e4e9e1] bg-white px-3 py-2.5 text-sm text-slate-700"
                >
                  <option value="all">
                    {isSyllabusSubject(subject)
                      ? "সব শ্রেণি"
                      : "সব অধ্যায়"}
                  </option>
                  {isSyllabusSubject(subject)
                    ? SYLLABUS_CLASSES.map((grade) => (
                        <option key={grade} value={grade}>
                          {getBanglaOrdinal(grade)} শ্রেণি
                        </option>
                      ))
                    : STUDY_CHAPTERS.map((chapter) => (
                        <option key={chapter} value={chapter}>
                          অধ্যায় {chapter}
                        </option>
                      ))}
                </select>
              </div>
            )}

            <div
              role="tablist"
              aria-label="Free ও Locked / Premium কনটেন্ট"
              className="mt-5 grid grid-cols-2 gap-3"
            >
              {(
                [
                  {
                    space: "free",
                    label: "ফ্রি",
                    count: freeLessonCount,
                  },
                  {
                    space: "premium",
                    label: "লকড / প্রিমিয়াম",
                    count: premiumLessonCount,
                  },
                ] as const
              ).map((space) => (
                <button
                  key={space.space}
                  type="button"
                  role="tab"
                  aria-selected={activeAccessSpace === space.space}
                  onClick={() => {
                    setSelectedLessonId(null);
                    setActiveAccessSpace(space.space);
                  }}
                  className={`rounded-xl border p-3 text-sm font-semibold transition ${
                    activeAccessSpace === space.space
                      ? "border-[#163d35] bg-[#163d35] text-white"
                      : "border-[#e4e9e1] bg-white text-slate-700 hover:border-[#39705b]"
                  }`}
                >
                  {space.label}
                  <span className="ml-2 text-xs opacity-75">
                    ({space.count})
                  </span>
                </button>
              ))}
            </div>

            {visibleLessons.length === 0 ? (
              <p className="mt-4 rounded-2xl border bg-white p-6 text-sm text-slate-600">
                {activeSection === "question-bank" && !isNoticeSubject
                  ? "প্রশ্ন ব্যাংকে এখনো কোনো কনটেন্ট যোগ করা হয়নি।"
                  : activeAccessSpace === "free"
                    ? "নির্বাচিত সেকশনে কোনো Free কনটেন্ট নেই।"
                    : "নির্বাচিত সেকশনে কোনো Locked / Premium কনটেন্ট নেই।"}
              </p>
            ) : (
              <div role="tabpanel" className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white divide-y divide-slate-200">
                {sortedVisibleLessons.map((lesson) => (
              <article
                key={lesson.id}
                className="pdf-page group bg-white"
              >
                <button
                  type="button"
                  aria-expanded={selectedLessonId === lesson.id}
                  onClick={() =>
                    setSelectedLessonId((current) =>
                      current === lesson.id ? null : lesson.id,
                    )
                  }
                  className={`flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#39705b] sm:px-6 ${
                    selectedLessonId === lesson.id ? "bg-emerald-50" : "bg-white"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#b66b3c]">
                      {lesson.module}
                    </p>
                    <h2 className="mt-0.5 text-base font-semibold text-[#21443a] sm:text-lg">
                      {lesson.title}
                    </h2>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        lesson.isFree
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {lesson.isFree ? "FREE" : "PREMIUM"}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex size-7 items-center justify-center rounded-full text-sm font-bold transition ${
                        selectedLessonId === lesson.id
                          ? "bg-[#163d35] text-white"
                          : "bg-[#eef5ef] text-[#39705b]"
                      }`}
                    >
                      {selectedLessonId === lesson.id ? "⌄" : "›"}
                    </span>
                  </div>
                </button>

                {selectedLessonId === lesson.id && (
                  <div className="border-t border-slate-100 px-5 py-4 sm:px-6">
                  {lesson.locked ? (
                    <p className="rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                      🔒 এই পাঠটি খুলতে অ্যাডমিনের অনুমতি প্রয়োজন।
                    </p>
                  ) : (
                    <div className="space-y-3">
                    {lesson.section === "study-note" ? (
                      <section className="bg-white">
                        {lesson.contentBn && (
                          <section className="mb-3 last:mb-0">
                            <h3 className="mb-1 text-sm font-semibold text-slate-800">
                              বাংলা
                            </h3>
                            <p className="whitespace-pre-wrap text-base leading-8 text-slate-800">
                              {lesson.contentBn}
                            </p>
                          </section>
                        )}
                        {lesson.contentEn && (
                          <section className="mb-3 last:mb-0">
                            <h3 className="mb-1 text-sm font-semibold text-slate-800">
                              ইংরেজি
                            </h3>
                            <p className="whitespace-pre-wrap text-base leading-8 text-slate-800">
                              {lesson.contentEn}
                            </p>
                          </section>
                        )}
                        {lesson.studyContent &&
                          Object.entries(lesson.studyContent)
                            .filter(([, value]) => value.trim())
                            .map(([key, value]) => {
                              const label =
                                getStudySubsection(
                                  subject,
                                  lesson.studyCategory || "",
                                )?.fields.find((field) => field.key === key)
                                  ?.label || key;
                              return (
                                <section
                                  key={`${lesson.id}-${key}`}
                                  className="mb-3 last:mb-0"
                                >
                                  <h3 className="mb-1 text-sm font-semibold text-slate-800">
                                    {label}
                                  </h3>
                                  <p className="whitespace-pre-wrap text-base leading-8 text-slate-800">
                                    {value}
                                  </p>
                                </section>
                              );
                            })}
                        {lesson.content && (
                          <p className="whitespace-pre-wrap text-base leading-8 text-slate-800">
                            {lesson.content}
                          </p>
                        )}
                        {lesson.noteImageUrls.length > 0 && (
                          <div className="flex flex-wrap gap-3">
                            {lesson.noteImageUrls.map((url, index) => (
                              <button
                                key={`${lesson.id}-image-${index}`}
                                type="button"
                                onClick={() => setSelectedImageUrl(url)}
                                aria-label={`নোটের ছবি ${index + 1} বড় করে দেখুন`}
                                className="overflow-hidden rounded-lg border bg-white"
                                onContextMenu={(event) => event.preventDefault()}
                              >
                                <Image
                                  src={url}
                                  alt={`নোটের ছবি ${index + 1}`}
                                  width={280}
                                  height={200}
                                  unoptimized
                                  draggable={false}
                                  className="h-40 w-56 object-contain"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </section>
                    ) : lesson.questionBank ? (
                      <p className="whitespace-pre-wrap text-base leading-8 text-slate-800">
                        {lesson.questionBank}
                      </p>
                    ) : null}
                    </div>
                  )}
                  </div>
                )}
              </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {selectedImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="নোটের ছবি"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setSelectedImageUrl(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setSelectedImageUrl(null);
          }}
        >
          <button
            type="button"
            autoFocus
            onClick={() => setSelectedImageUrl(null)}
            className="absolute right-4 top-4 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900"
          >
            বন্ধ করুন
          </button>
          <Image
            src={selectedImageUrl}
            alt="নোটের বড় ছবি"
            width={1600}
            height={1200}
            unoptimized
            draggable={false}
            onContextMenu={(event) => event.preventDefault()}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[85vh] w-auto max-w-[92vw] object-contain"
          />
        </div>
      )}
    </main>
  );
}
