"use client";

import { useState, type FormEvent } from "react";
import { useStudent } from "@/app/components/StudentGate";

export default function StudyAgentPage() {
  const student = useStudent();
  const [subject, setSubject] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [message, setMessage] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const askQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!student) return;
    setLoading(true);
    setMessage("");
    setAnswer("");
    try {
      const response = await fetch("/api/study-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: student.id,
          studentClass: student.studentClass,
          subject,
          lessonTitle,
          question,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "উত্তর পাওয়া যায়নি। একটু পরে আবার চেষ্টা করুন।");
        return;
      }
      setAnswer(data.answer);
      setRemaining(typeof data.remaining === "number" ? data.remaining : null);
    } catch {
      setMessage("সংযোগে সমস্যা হয়েছে। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_15%_8%,rgba(255,255,255,.9)_0_3%,transparent_15%),linear-gradient(135deg,#FFFBEB_0%,#FEF08A_48%,#FDE047_100%)] px-4 py-6 text-[#163d35] sm:px-6">
      <section className="mx-auto max-w-3xl rounded-2xl border border-[#eab308]/40 bg-white/80 p-4 shadow-[0_8px_24px_rgba(234,179,8,.18)] sm:p-6">
        <p className="text-xs font-bold tracking-wide text-[#9a6b0a]">SAS PIONEER • {student?.studentClass}</p>
        <h1 className="mt-1 text-2xl font-black">AI পড়াশোনা সহকারী</h1>
        <p className="mt-2 text-sm text-[#52655d]">পাঠের বিষয় লিখে সহজ বাংলায় পড়াশোনার প্রশ্ন করুন।</p>
        <form onSubmit={askQuestion} className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold">
              বিষয়
              <input value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dfd6ae] bg-white px-3 py-2 text-sm" placeholder="যেমন: গণিত" />
            </label>
            <label className="text-xs font-semibold">
              পাঠের নাম
              <input value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dfd6ae] bg-white px-3 py-2 text-sm" placeholder="ঐচ্ছিক" />
            </label>
          </div>
          <label className="block text-xs font-semibold">
            আপনার প্রশ্ন
            <textarea required maxLength={2000} value={question} onChange={(event) => setQuestion(event.target.value)} rows={4} className="mt-1 w-full rounded-lg border border-[#dfd6ae] bg-white px-3 py-2 text-sm" placeholder="কোন বিষয়টি বুঝতে সাহায্য দরকার?" />
          </label>
          <button type="submit" disabled={loading} className="rounded-full border-2 border-[#d49a08] bg-[linear-gradient(135deg,#fff3a6,#eab308_58%,#b77908)] px-5 py-2 text-sm font-black text-[#5f4305] shadow-[0_5px_14px_rgba(234,179,8,.25)] disabled:opacity-60">
            {loading ? "উত্তর খোঁজা হচ্ছে..." : "প্রশ্ন করুন"}
          </button>
        </form>
        {remaining !== null && <p className="mt-3 text-xs text-[#52655d]">আজকের বাকি প্রশ্ন: {remaining}</p>}
        {message && <p role="status" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
        {answer && <article className="mt-4 whitespace-pre-wrap rounded-xl border border-[#e6d58a] bg-white p-4 text-sm leading-7">{answer}</article>}
      </section>
    </main>
  );
}
