"use client";

import { useEffect, useMemo, useState } from "react";
import { useStudent } from "@/app/components/StudentGate";
import { getCachedChapterKeys, getChapter, saveChapter, type CachedChapter } from "@/lib/textbook-cache";
import { TEXTBOOKS } from "@/lib/textbooks";

type ChapterResponse = Partial<CachedChapter> & {
  error?: string;
  fallbackUrl?: string;
};

function currentTimestamp() {
  return Date.now();
}

export default function TextbooksPage() {
  const student = useStudent();
  const classLevel = student?.studentClass ?? "";
  const books = useMemo(
    () => TEXTBOOKS.filter((book) => book.classLevel === classLevel),
    [classLevel],
  );
  const [selectedBookId, setSelectedBookId] = useState("");
  const [cachedKeys, setCachedKeys] = useState<string[]>([]);
  const [chapter, setChapter] = useState<CachedChapter | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const selectedBook = books.find((book) => book.id === selectedBookId) ?? books[0];

  useEffect(() => {
    void getCachedChapterKeys().then(setCachedKeys);
  }, []);

  const openChapter = async (item: (typeof books)[number]["chapters"][number]) => {
    setLoading(true);
    setMessage("");
    setFallbackUrl(item.fallbackUrl);
    let cached: CachedChapter | null = null;
    try {
      cached = await getChapter(item.chapterKey);
    } catch (error) {
      console.error("Failed to read cached textbook chapter:", error);
    }
    if (cached?.version === item.version) {
      setChapter(cached);
      setLoading(false);
      return;
    }

    if (!navigator.onLine) {
      setChapter(cached);
      setMessage(cached
        ? "সংরক্ষিত কপিটি পুরোনো সংস্করণ; ইন্টারনেট চালু হলে হালনাগাদ হবে।"
        : "অধ্যায়টি অফলাইনে সংরক্ষিত নেই, পড়ার জন্য ইন্টারনেট চালু করুন।");
      setLoading(false);
      return;
    }

    try {
      const params = new URLSearchParams({
        studentId: student?.id || "",
        studentClass: classLevel,
      });
      const response = await fetch(
        `/api/textbooks/${encodeURIComponent(item.chapterKey)}?${params.toString()}`,
        {
        cache: "no-store",
        },
      );
      const result = (await response.json()) as ChapterResponse;
      if (!response.ok || typeof result.content !== "string") {
        setChapter(cached);
        setMessage(result.error || "এই অধ্যায়ের ডিজিটাল লেখা এখনো যোগ করা হয়নি।");
        setFallbackUrl(result.fallbackUrl || item.fallbackUrl);
        setLoading(false);
        return;
      }

      const now = currentTimestamp();
      const fresh: CachedChapter = {
        chapterKey: item.chapterKey,
        classLevel: item.classLevel,
        subject: item.subject,
        title: item.title,
        content: result.content,
        version: typeof result.version === "string" ? result.version : item.version,
        cachedAt: now,
        lastOpenedAt: now,
      };
      setChapter(fresh);
      try {
        await saveChapter(fresh);
        setCachedKeys((keys) => [...new Set([...keys, item.chapterKey])]);
      } catch {
        setMessage("অধ্যায়টি পড়া যাবে, তবে এই ডিভাইসে অফলাইনের জন্য সংরক্ষণ করা যায়নি।");
      }
    } catch {
      setChapter(cached);
      setMessage(cached
        ? "ইন্টারনেট সংযোগ পাওয়া যায়নি; সংরক্ষিত অধ্যায়টি দেখানো হচ্ছে।"
        : "অধ্যায়টি লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_15%_8%,rgba(255,255,255,.9)_0_3%,transparent_15%),linear-gradient(135deg,#FFFBEB_0%,#FEF08A_48%,#FDE047_100%)] px-4 py-6 text-[#163d35] sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 rounded-2xl border border-[#eab308]/40 bg-white/75 p-4 shadow-[0_8px_24px_rgba(234,179,8,.18)]">
          <p className="text-xs font-bold tracking-wide text-[#9a6b0a]">SAS PIONEER • {classLevel}</p>
          <h1 className="mt-1 text-2xl font-black">পাঠ্যবই</h1>
          <p className="mt-1 text-sm text-[#52655d]">আপনার নিবন্ধিত শ্রেণির বই ও অধ্যায় বেছে নিন।</p>
        </header>

        <div className="grid gap-4 md:grid-cols-[220px_1fr]">
          <aside className="flex gap-2 overflow-x-auto md:flex-col">
            {books.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => {
                  setSelectedBookId(book.id);
                  setChapter(null);
                  setMessage("");
                }}
                className={`shrink-0 rounded-xl border px-3 py-2 text-left text-sm font-bold shadow-sm ${
                  selectedBook?.id === book.id
                    ? "border-[#d49a08] bg-[linear-gradient(135deg,#fff3a6,#eab308)] text-[#5f4305]"
                    : "border-white/80 bg-white/75 text-[#52655d]"
                }`}
              >
                {book.title}
              </button>
            ))}
          </aside>

          <section className="rounded-2xl border border-[#eab308]/30 bg-white/70 p-3 shadow-sm sm:p-4">
            <h2 className="mb-3 text-lg font-extrabold">{selectedBook?.title || "বই পাওয়া যায়নি"}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {selectedBook?.chapters.map((item) => (
                <button
                  type="button"
                  key={item.chapterKey}
                  onClick={() => void openChapter(item)}
                  className="rounded-xl border border-[#edcf58] bg-[linear-gradient(155deg,#fffef2,#fff2a1)] px-3 py-2 text-left text-sm font-bold shadow-[0_3px_10px_rgba(234,179,8,.16)] transition hover:-translate-y-0.5"
                >
                  <span>{item.title}</span>
                  {cachedKeys.includes(item.chapterKey) && (
                    <span className="mt-1 block text-[10px] font-semibold text-emerald-700">অফলাইনে আছে</span>
                  )}
                </button>
              ))}
            </div>
            {loading && <p className="mt-4 text-sm text-slate-600">অধ্যায় লোড হচ্ছে...</p>}
            {message && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <p>{message}</p>
                {fallbackUrl && (
                  <a className="mt-2 inline-block font-bold underline" href={fallbackUrl} target="_blank" rel="noreferrer">
                    NCTB-এর অফিসিয়াল বইয়ের পৃষ্ঠা খুলুন
                  </a>
                )}
              </div>
            )}
            {chapter && (
              <article className="mt-4 whitespace-pre-wrap rounded-xl border border-[#e6d58a] bg-white/90 p-4 text-sm leading-7">
                <h3 className="mb-3 text-base font-extrabold">{chapter.title}</h3>
                {chapter.content}
              </article>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
