"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStudent } from "@/app/components/StudentGate";
import {
  PRIMARY_EDUCATION_MEDAL_GRADES,
  getStudentGrade,
  isPrimaryEducationMedalSubject,
} from "@/lib/study-subsections";

const courses = [
  {
    subject: "নোটিশ",
    name: "নোটিশ",
    level: "NOTICES",
    title: "নোটিশ",
    description: "প্রাইমারি, মাধ্যমিক ও উচ্চ মাধ্যমিক নোটিশ দেখুন।",
    lessons: "প্রাইমারি, মাধ্যমিক ও উচ্চ মাধ্যমিক",
    color: "bg-[#86aaf4] text-[#1d3d82]",
    mark: "01",
  },
  {
    subject: "Bangla",
    name: "বাংলা",
    level: "LANGUAGE & LITERATURE",
    title: "বাংলা ভাষা ও সাহিত্য",
    description: "বাংলা পাঠ, লেখা, ব্যাকরণ ও সাহিত্যচর্চায় দক্ষতা বাড়ান।",
    lessons: "১২টি পাঠ",
    color: "bg-[#ff8fa3] text-[#74192a]",
    mark: "02",
  },
  {
    subject: "English",
    name: "ইংরেজি",
    level: "ALL LEVELS",
    title: "আত্মবিশ্বাসে ইংরেজি",
    description: "নিজের গতিতে পড়া, লেখা ও যোগাযোগের দক্ষতা বাড়ান।",
    lessons: "১৬টি পাঠ",
    color: "bg-[#ffb36b] text-[#71320b]",
    mark: "03",
  },
  {
    subject: "Mathematics",
    name: "গণিত",
    level: "MIDDLE SCHOOL",
    title: "সহজ গণিত",
    description: "সংখ্যা, ধারা ও সমস্যা সমাধানে শক্ত ভিত্তি গড়ে তুলুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#62d9a7] text-[#083f2e]",
    mark: "04",
  },
  {
    subject: "BGS",
    name: "বাংলাদেশ ও বিশ্ব পরিচয়",
    level: "SOCIAL STUDIES",
    title: "বাংলাদেশ ও বিশ্ব পরিচয়",
    description: "বাংলাদেশের ইতিহাস, সংস্কৃতি, ভূগোল, সমাজ ও বিশ্বসম্পর্ক জানুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#70bff2] text-[#174d70]",
    mark: "05",
  },
  {
    subject: "Science",
    name: "বিজ্ঞান",
    level: "MIDDLE SCHOOL",
    title: "কৌতুহলী বিজ্ঞান",
    description: "সহজ ধারণা ও চিন্তার মাধ্যমে চারপাশের বিশ্বকে জানুন।",
    lessons: "১০টি পাঠ",
    color: "bg-[#9daeff] text-[#26358a]",
    mark: "06",
  },
  {
    subject: "Islam",
    name: "ধর্ম",
    level: "RELIGIOUS STUDIES",
    title: "ধর্ম",
    description: "ধর্মীয় বিশ্বাস, মূল্যবোধ, ইতিহাস ও অনুশীলন বুঝুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#a8df70] text-[#365f16]",
    mark: "07",
  },
  {
    subject: "ICT",
    name: "তথ্য ও যোগাযোগ প্রযুক্তি",
    level: "DIGITAL SKILLS",
    title: "তথ্য ও যোগাযোগ প্রযুক্তি",
    description: "প্রযুক্তির মূল ধারণা, কোডিং ও অনলাইন নিরাপত্তা শিখুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#57cddd] text-[#155862]",
    mark: "08",
  },
  {
    subject: "বাংলাদেশের সংস্কৃতি",
    name: "বাংলাদেশের সংস্কৃতি",
    level: "CULTURE",
    title: "বাংলাদেশের সংস্কৃতি",
    description: "বাংলাদেশের ঐতিহ্য, সংস্কৃতি, ভাষা ও জনজীবন জানুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#70bfa8] text-[#174f43]",
    mark: "09",
  },
  {
    subject: "খোলাধুলা",
    name: "খোলাধুলা",
    level: "SPORTS",
    title: "খোলাধুলা",
    description: "খেলাধুলার নিয়ম, কৌশল ও স্বাস্থ্যসচেতনতা শিখুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#4ec4c7] text-[#14575a]",
    mark: "10",
  },
  {
    subject: "আমার কারিগরি শিক্ষা",
    name: "আমার কারিগরি শিক্ষা",
    level: "VOCATIONAL EDUCATION",
    title: "আমার কারিগরি শিক্ষা",
    description: "কারিগরি দক্ষতা ও ব্যবহারিক শিক্ষার পাঠ শিখুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#f0a35e] text-[#754417]",
    mark: "11",
  },
  {
    subject: "আনন্দময় শিক্ষা",
    name: "আনন্দময় শিক্ষা",
    level: "JOYFUL LEARNING",
    title: "আনন্দময় শিক্ষা",
    description: "আনন্দ ও খেলাভিত্তিক পদ্ধতিতে নতুন শিক্ষা উপভোগ করুন।",
    lessons: "১২টি পাঠ",
    color: "bg-[#e0a4ef] text-[#643270]",
    mark: "12",
  },
  {
    subject: "বৃত্তি",
    name: "বৃত্তি",
    level: "SCHOLARSHIP",
    title: "বৃত্তি",
    description: "প্রাথমিক ও জুনিয়ন বৃত্তি প্রস্তুতির পাঠ ও অধ্যয়ন উপকরণ।",
    lessons: "প্রাথমিক ও জুনিয়ন বৃত্তি",
    color: "bg-[#ffd45c] text-[#795400]",
    mark: "13",
  },
  {
    subject: "প্রাথমিক শিক্ষা পদক",
    name: "প্রাথমিক শিক্ষা পদক",
    level: "PRIMARY EDUCATION MEDAL",
    title: "প্রাথমিক শিক্ষা পদক",
    description: "বাংলা, ইংরেজি, গণিত ও অন্যান্য বিষয়ে প্রস্তুতি।",
    lessons: "বাংলা, ইংরেজি, গণিত ও অন্যান্য",
    color: "bg-[#5fd6c4] text-[#145c50]",
    mark: "14",
  },
  {
    subject: "আমার পরীক্ষাসমূহ",
    name: "আমার পরীক্ষাসমূহ",
    level: "EXAMS",
    title: "আমার পরীক্ষাসমূহ",
    description: "প্রথম থেকে দ্বাদশ শ্রেণির বিষয়ভিত্তিক পরীক্ষা ও লাইভ পরীক্ষা।",
    lessons: "১ম–১২শ শ্রেণি",
    color: "bg-[#ff7f7f] text-[#7e1e1e]",
    mark: "15",
  },
  {
    subject: "সিলেবাস ও অন্যান্য",
    level: "SYLLABUS & RESOURCES",
    title: "সিলেবাস ও অন্যান্য",
    description:
      "সিলেবাস, অতিরিক্ত নোট, প্রয়োজনীয় তথ্য ও অন্যান্য শিক্ষাসামগ্রী।",
    lessons: "সিলেবাস, নোট ও অন্যান্য",
    color: "bg-[#c79bf5] text-[#53256f]",
    mark: "16",
  },
];

const steps = [
  {
    number: "01",
    title: "শেখার শুরু খুঁজুন",
    description: "আপনার পছন্দের বিষয় ও শেখার পথ বেছে নিন।",
  },
  {
    number: "02",
    title: "একটি করে ধাপ শিখুন",
    description: "পরিষ্কার পাঠের মাধ্যমে ধাপে ধাপে অগ্রগতি নিশ্চিত করুন।",
  },
  {
    number: "03",
    title: "কতদূর এগিয়েছেন দেখুন",
    description: "নতুন দক্ষতা অর্জন করে আত্মবিশ্বাস ও গভীর বোঝাপড়া গড়ুন।",
  },
];

const subjectVisuals: Record<
  string,
  { card: string; badge: string; glow: string }
> = {
  নোটিশ: {
    card: "border-[#2457e6]/85 bg-[linear-gradient(145deg,#fffef8,#eff4ff)] shadow-[0_16px_42px_rgba(36,87,230,0.28),0_0_24px_rgba(59,130,246,0.18),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:left-2 before:right-2 before:top-0 before:h-[48%] before:rounded-t-full before:bg-[linear-gradient(180deg,rgba(255,255,255,.82),transparent)] bg-[linear-gradient(135deg,#75a6ff_0%,#2457e6_58%,#12309e_100%)] text-white ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.75),0_8px_18px_rgba(36,87,230,.48)]",
    glow: "bg-[radial-gradient(circle,#86aaf4_0%,transparent_68%)]",
  },
  Mathematics: {
    card: "border-[#10a85f]/85 bg-[linear-gradient(145deg,#fffef8,#edfff2)] shadow-[0_16px_42px_rgba(16,168,95,0.26),0_0_24px_rgba(52,211,153,0.18),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:left-2 before:right-2 before:top-0 before:h-[48%] before:rounded-t-full before:bg-[linear-gradient(180deg,rgba(255,255,255,.82),transparent)] bg-[linear-gradient(135deg,#55eda7_0%,#10a85f_58%,#08723f_100%)] text-[#052e20] ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.8),0_8px_18px_rgba(16,168,95,.48)]",
    glow: "bg-[radial-gradient(circle,#62d9a7_0%,transparent_68%)]",
  },
  English: {
    card: "border-[#f59e0b]/85 bg-[linear-gradient(145deg,#fffef8,#fff7df)] shadow-[0_16px_42px_rgba(245,158,11,0.28),0_0_24px_rgba(251,191,36,0.22),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:-right-2 before:top-1/2 before:-translate-y-1/2 before:border-y-[14px] before:border-l-[10px] before:border-y-transparent before:border-l-[#e87912] after:absolute after:left-3 after:top-1 after:h-[42%] after:w-[65%] after:rounded-full after:bg-[linear-gradient(90deg,rgba(255,255,255,.88),transparent)] bg-[linear-gradient(135deg,#ffe98a_0%,#f59e0b_58%,#d97706_100%)] text-[#71320b] ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.82),0_8px_18px_rgba(245,158,11,.48)]",
    glow: "bg-[radial-gradient(circle,#ffb36b_0%,transparent_68%)]",
  },
  Science: {
    card: "border-[#4338ca]/85 bg-[linear-gradient(145deg,#fffef8,#f1efff)] shadow-[0_16px_42px_rgba(67,56,202,0.28),0_0_24px_rgba(99,102,241,0.18),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:left-2 before:right-2 before:top-0 before:h-[48%] before:rounded-t-full before:bg-[linear-gradient(180deg,rgba(255,255,255,.82),transparent)] bg-[linear-gradient(135deg,#818cf8_0%,#4338ca_58%,#312e81_100%)] text-white ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.78),0_8px_18px_rgba(67,56,202,.48)]",
    glow: "bg-[radial-gradient(circle,#9daeff_0%,transparent_68%)]",
  },
  Bangla: {
    card: "border-[#dc2249]/85 bg-[linear-gradient(145deg,#fffef8,#ffedf2)] shadow-[0_16px_42px_rgba(220,34,73,0.26),0_0_24px_rgba(244,63,94,0.18),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:-right-2 before:top-1/2 before:-translate-y-1/2 before:border-y-[14px] before:border-l-[10px] before:border-y-transparent before:border-l-[#bd1e3a] after:absolute after:left-3 after:top-1 after:h-[42%] after:w-[65%] after:rounded-full after:bg-[linear-gradient(90deg,rgba(255,255,255,.88),transparent)] bg-[linear-gradient(135deg,#ff8799_0%,#dc2249_58%,#9f1234_100%)] text-white ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.78),0_8px_18px_rgba(220,34,73,.48)]",
    glow: "bg-[radial-gradient(circle,#ff8fa3_0%,transparent_68%)]",
  },
  BGS: {
    card: "border-[#0891b2]/85 bg-[linear-gradient(145deg,#fffef8,#eafdff)] shadow-[0_16px_42px_rgba(8,145,178,0.28),0_0_24px_rgba(34,211,238,0.18),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:left-2 before:right-2 before:top-0 before:h-[48%] before:rounded-t-full before:bg-[linear-gradient(180deg,rgba(255,255,255,.86),transparent)] bg-[linear-gradient(135deg,#67e8f9_0%,#0891b2_58%,#155e75_100%)] text-[#092f3a] ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.84),0_8px_18px_rgba(8,145,178,.48)]",
    glow: "bg-[radial-gradient(circle,#70bff2_0%,transparent_68%)]",
  },
  Islam: {
    card: "border-[#84cc16]/85 bg-[linear-gradient(145deg,#fffef8,#f7ffe2)] shadow-[0_16px_42px_rgba(132,204,22,0.26),0_0_24px_rgba(163,230,53,0.18),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:-right-2 before:top-1/2 before:-translate-y-1/2 before:border-y-[14px] before:border-l-[10px] before:border-y-transparent before:border-l-[#4d7c0f] after:absolute after:left-3 after:top-1 after:h-[42%] after:w-[65%] after:rounded-full after:bg-[linear-gradient(90deg,rgba(255,255,255,.86),transparent)] bg-[linear-gradient(135deg,#d9f99d_0%,#84cc16_58%,#4d7c0f_100%)] text-[#1f3c09] ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.84),0_8px_18px_rgba(132,204,22,.46)]",
    glow: "bg-[radial-gradient(circle,#a8df70_0%,transparent_68%)]",
  },
  ICT: {
    card: "border-[#0891a8]/85 bg-[linear-gradient(145deg,#fffef8,#eaffff)] shadow-[0_16px_42px_rgba(8,145,168,0.28),0_0_24px_rgba(34,211,238,0.2),inset_0_1px_0_rgba(255,255,255,.95)]",
    badge: "before:absolute before:left-2 before:right-2 before:top-0 before:h-[48%] before:rounded-t-full before:bg-[linear-gradient(180deg,rgba(255,255,255,.86),transparent)] bg-[linear-gradient(135deg,#67e8f9_0%,#0891a8_58%,#155e75_100%)] text-[#07343d] ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.84),0_8px_18px_rgba(8,145,168,.48)]",
    glow: "bg-[radial-gradient(circle,#57cddd_0%,transparent_68%)]",
  },
  "বাংলাদেশের সংস্কৃতি": {
    card: "border-[#20a08a]/45 bg-[linear-gradient(145deg,#ffffff,#effaf7)] shadow-[0_12px_32px_rgba(32,160,138,0.12)]",
    badge: "bg-[linear-gradient(135deg,#79dcc4,#20a08a)] text-[#16483e] shadow-[inset_0_1px_0_rgba(255,255,255,.82),0_6px_14px_rgba(32,160,138,.22)]",
    glow: "bg-[radial-gradient(circle,#70bfa8_0%,transparent_68%)]",
  },
  খোলাধুলা: {
    card: "border-[#28adb2]/45 bg-[linear-gradient(145deg,#ffffff,#effdfe)] shadow-[0_12px_32px_rgba(40,173,178,0.12)]",
    badge: "bg-[linear-gradient(135deg,#75dde1,#28adb2)] text-[#14575a] shadow-[inset_0_1px_0_rgba(255,255,255,.82),0_6px_14px_rgba(40,173,178,.22)]",
    glow: "bg-[radial-gradient(circle,#4ec4c7_0%,transparent_68%)]",
  },
  "আমার কারিগরি শিক্ষা": {
    card: "border-[#e58b3d]/45 bg-[linear-gradient(145deg,#ffffff,#fff7ed)] shadow-[0_12px_32px_rgba(229,139,61,0.12)]",
    badge: "bg-[linear-gradient(135deg,#ffc27f,#e58b3d)] text-[#754417] shadow-[inset_0_1px_0_rgba(255,255,255,.82),0_6px_14px_rgba(229,139,61,.22)]",
    glow: "bg-[radial-gradient(circle,#f0a35e_0%,transparent_68%)]",
  },
  "আনন্দময় শিক্ষা": {
    card: "border-[#c778d9]/45 bg-[linear-gradient(145deg,#ffffff,#fdf4ff)] shadow-[0_12px_32px_rgba(199,120,217,0.12)]",
    badge: "bg-[linear-gradient(135deg,#efbaf7,#c778d9)] text-[#643270] shadow-[inset_0_1px_0_rgba(255,255,255,.82),0_6px_14px_rgba(199,120,217,.22)]",
    glow: "bg-[radial-gradient(circle,#e0a4ef_0%,transparent_68%)]",
  },
};

function getSubjectVisual(subject: string) {
  return (
    subjectVisuals[subject] || {
      card: "border-[#eab308]/75 bg-[linear-gradient(145deg,#fffef8,#fff8d6)] shadow-[0_16px_42px_rgba(234,179,8,0.22),0_0_24px_rgba(250,204,21,0.16),inset_0_1px_0_rgba(255,255,255,.95)]",
      badge: "before:absolute before:left-2 before:right-2 before:top-0 before:h-[48%] before:rounded-t-full before:bg-[linear-gradient(180deg,rgba(255,255,255,.82),transparent)] bg-[linear-gradient(135deg,#fde68a_0%,#eab308_58%,#a16207_100%)] text-[#5f4305] ring-1 ring-white/70 shadow-[inset_0_2px_2px_rgba(255,255,255,.84),0_8px_18px_rgba(234,179,8,.42)]",
      glow: "bg-[radial-gradient(circle,#fde047_0%,transparent_68%)]",
    }
  );
}

export default function Home() {
  const student = useStudent();
  const [hasLiveClass, setHasLiveClass] = useState(false);
  const [hasRecentNotice, setHasRecentNotice] = useState(false);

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
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { hasLiveClass?: boolean } | null) => {
        if (data) setHasLiveClass(data.hasLiveClass === true);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      });

    return () => controller.abort();
  }, [student]);

  useEffect(() => {
    if (!student) return;

    const controller = new AbortController();
    const params = new URLSearchParams({
      subject: "নোটিশ",
      studentId: student.id,
      studentClass: student.studentClass,
    });

    fetch(`/api/lessons?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { lessons?: Array<{ createdAt?: string }> } | null) => {
        if (!data?.lessons) {
          setHasRecentNotice(false);
          return;
        }

        const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        setHasRecentNotice(
          data.lessons.some((lesson) => {
            if (!lesson.createdAt) return false;
            const createdAt = Date.parse(lesson.createdAt);
            return Number.isFinite(createdAt) && createdAt >= oneWeekAgo;
          }),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setHasRecentNotice(false);
      });

    return () => controller.abort();
  }, [student]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_15%_8%,rgba(255,255,255,.95)_0_3%,transparent_15%),radial-gradient(circle_at_82%_18%,rgba(254,240,138,.82)_0_4%,transparent_19%),linear-gradient(135deg,#FFFBEB_0%,#FEF08A_48%,#FDE047_100%)] text-[#163d35]">
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-[#eab308]/20 bg-[linear-gradient(180deg,rgba(255,251,235,.82),rgba(255,248,200,.36))] px-6 py-5 backdrop-blur-sm lg:px-10">
        <a
          aria-label="SAS Pioneer Education Hub home"
          className="flex items-center gap-3"
          href="#home"
        >
          <span className="relative flex size-11 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#facc15] bg-[linear-gradient(145deg,#fff176,#eab308_58%,#a16207)] text-sm font-black tracking-wide text-[#5f4305] shadow-[0_8px_22px_rgba(234,179,8,.38),inset_0_2px_2px_rgba(255,255,255,.8)]">
            <span aria-hidden="true" className="absolute left-1 right-1 top-0 h-1/2 rounded-t-xl bg-[linear-gradient(180deg,rgba(255,255,255,.24),transparent)]" />
            SAS
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-bold text-[#183a34]">
              Pioneer
            </span>
            <span className="block text-xs text-[#66776f]">
              Education Hub
            </span>
          </span>
        </a>

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-8 text-sm font-medium text-[#52655d] md:flex"
        >
          <Link
            className="relative flex items-center gap-2 overflow-hidden rounded-full border-2 border-[#ef4444] bg-[linear-gradient(135deg,#ff8a8a_0%,#ef4444_58%,#b91c1c_100%)] px-4 py-2 text-sm font-black text-white shadow-[0_8px_22px_rgba(239,68,68,.38),inset_0_2px_2px_rgba(255,255,255,.72)] transition hover:-translate-y-1"
            href="/live"
          >
            লাইভ
            {hasLiveClass && (
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-black tracking-wide text-white">
                LIVE
              </span>
            )}
          </Link>
          <Link
            className="relative overflow-hidden rounded-full border-2 border-[#f59e0b] bg-[linear-gradient(135deg,#fde68a_0%,#f59e0b_58%,#d97706_100%)] px-4 py-2 font-black text-[#5f4305] shadow-[0_8px_22px_rgba(245,158,11,.38),inset_0_2px_2px_rgba(255,255,255,.78)] transition hover:-translate-y-1"
            href="/exams"
          >
            পরীক্ষাসমূহ
          </Link>
          <Link
            className="relative overflow-hidden rounded-full border-2 border-[#2457e6] bg-[linear-gradient(135deg,#75a6ff_0%,#2457e6_58%,#173fae_100%)] px-4 py-2 font-black text-white shadow-[0_8px_22px_rgba(36,87,230,.42),inset_0_2px_2px_rgba(255,255,255,.72)] transition hover:-translate-y-1"
            href={`/lessons/${encodeURIComponent("নোটিশ")}`}
          >
            নোটিশ
            {hasRecentNotice && (
              <span className="notice-blink absolute -right-2 -top-2 rounded-full border border-white bg-red-600 px-2 py-1 text-[8px] font-black leading-none text-white shadow-[0_4px_10px_rgba(220,38,38,.5)]">
                NEW
              </span>
            )}
          </Link>
          <a className="transition hover:text-[#163d35]" href="#courses">
            বিষয়
          </a>
          <a className="transition hover:text-[#163d35]" href="#approach">
            আমাদের পদ্ধতি
          </a>
          <a className="transition hover:text-[#163d35]" href="#contact">
            যোগাযোগ
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            className="relative overflow-hidden rounded-full border-2 border-[#2457e6] bg-[linear-gradient(135deg,#75a6ff_0%,#2457e6_58%,#173fae_100%)] px-4 py-3 text-sm font-black text-white shadow-[0_9px_24px_rgba(36,87,230,.44),inset_0_2px_2px_rgba(255,255,255,.72)] transition hover:-translate-y-1"
            href={`/lessons/${encodeURIComponent("নোটিশ")}`}
          >
            নোটিশ
            {hasRecentNotice && (
              <span className="notice-blink absolute -right-2 -top-2 rounded-full border border-white bg-red-600 px-2 py-1 text-[8px] font-black leading-none text-white shadow-[0_4px_10px_rgba(220,38,38,.5)]">
                NEW
              </span>
            )}
          </Link>
          <Link
            className="relative overflow-hidden rounded-full border-2 border-[#f59e0b] bg-[linear-gradient(135deg,#fde68a_0%,#f59e0b_58%,#d97706_100%)] px-3 py-3 text-xs font-black text-[#5f4305] shadow-[0_9px_24px_rgba(245,158,11,.42),inset_0_2px_2px_rgba(255,255,255,.78)] transition hover:-translate-y-1"
            href="/exams"
          >
            পরীক্ষাসমূহ
          </Link>
          <Link
            className="relative overflow-hidden rounded-full border-2 border-[#f59e0b] bg-[linear-gradient(135deg,#fff3a6_0%,#eab308_58%,#b77908_100%)] px-4 py-2 font-black text-[#5f4305] shadow-[0_8px_22px_rgba(245,158,11,.38),inset_0_2px_2px_rgba(255,255,255,.78)] transition hover:-translate-y-1"
            href="/textbooks"
          >
            পাঠ্যবই
          </Link>
          <Link
            className="relative overflow-hidden rounded-full border-2 border-[#f59e0b] bg-white/70 px-4 py-2 font-black text-[#725009] shadow-sm transition hover:-translate-y-1"
            href="/study-agent"
          >
            AI সহকারী
          </Link>
          <Link
            className="relative overflow-hidden rounded-full border-2 border-[#ef4444] bg-[linear-gradient(135deg,#ff8a8a_0%,#ef4444_58%,#b91c1c_100%)] px-4 py-3 text-sm font-black text-white shadow-[0_9px_24px_rgba(239,68,68,.42),inset_0_2px_2px_rgba(255,255,255,.72)] transition hover:-translate-y-1"
            href="/live"
          >
            লাইভ
            {hasLiveClass && (
              <span className="absolute -right-2 -top-2 rounded-full bg-red-600 px-1.5 py-1 text-[8px] font-black leading-none text-white">
                LIVE
              </span>
            )}
          </Link>
          <a
            className="hidden rounded-full bg-[#163d35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#24584b] sm:inline-flex"
            href="#courses"
          >
            বিষয় দেখুন <span aria-hidden="true">→</span>
          </a>
        </div>
      </header>

      <section
        aria-labelledby="courses-title"
        className="mx-auto max-w-7xl px-6 pb-10 pt-6 lg:px-10"
        id="courses"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66b3c]">
              বিষয় নির্বাচন করুন
            </p>
            <h2
              className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[#163d35] sm:text-4xl"
              id="courses-title"
            >
              কোন বিষয়ের পাঠ পড়তে চান?
            </h2>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">
          {courses.map((course) => {
            if (
              isPrimaryEducationMedalSubject(course.subject) &&
              (() => {
                const grade = getStudentGrade(student?.studentClass || "");
                return (
                  grade === null ||
                  !PRIMARY_EDUCATION_MEDAL_GRADES.includes(
                    grade as (typeof PRIMARY_EDUCATION_MEDAL_GRADES)[number],
                  )
                );
              })()
            ) {
              return null;
            }
            const courseHref =
              course.subject === "আমার পরীক্ষাসমূহ"
                ? "/exams"
                : `/lessons/${encodeURIComponent(course.subject)}`;
            const visual = getSubjectVisual(course.subject);
            return (
              <Link
                href={courseHref}
                key={course.title}
                aria-label={`বিষয়ের Free ও Premium পাঠ দেখুন: ${course.name}`}
                className={`group relative isolate overflow-hidden rounded-2xl border-2 p-4 text-left transition duration-300 hover:-translate-y-2 hover:scale-[1.018] ${visual.card}`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-7 -top-8 size-24 rounded-full opacity-40 blur-xl ${visual.glow}`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-0 h-8 w-full bg-[linear-gradient(125deg,rgba(255,255,255,.95),rgba(255,255,255,.12)_38%,transparent_60%)]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-12 size-2 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,.95)] opacity-80"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-8 top-8 h-1 w-5 rotate-45 rounded-full bg-white/75 blur-[1px]"
                />
                <div className="relative flex items-start justify-between gap-2">
                  <span className={`relative isolate max-w-[82%] overflow-visible rounded-full px-3.5 py-2 text-base font-[900] leading-tight sm:text-lg ${visual.badge}`}>
                    {course.name}
                    {course.subject === "নোটিশ" && hasRecentNotice && (
                      <span className="notice-blink absolute -right-3 -top-3 rounded-full border-2 border-white bg-red-600 px-2 py-1 text-[8px] font-black leading-none text-white shadow-[0_4px_12px_rgba(220,38,38,.55)]">
                        NEW
                      </span>
                    )}
                  </span>
                  <span className="text-xs font-medium text-[#a1aaa3]">
                    {course.mark}
                  </span>
                </div>
                <p className="mt-4 text-xs leading-5 text-[#718078]">
                  {course.lessons}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="hero-title"
        className="relative mx-auto grid max-w-7xl items-center gap-12 overflow-hidden px-6 pb-20 pt-12 md:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-28"
        id="home"
      >
        <div className="relative z-10">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d7e5dc] bg-white/70 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#39705b]">
            <span className="size-2 rounded-full bg-[#e89b57]" />
            শেখার নতুন দিগন্ত
          </p>
          <h1
            className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-[-0.045em] text-[#163d35] sm:text-6xl lg:text-7xl"
            id="hero-title"
          >
            কৌতূহলী হন।
            <br />
            <span className="text-[#d77c45]">আরও এগিয়ে যান।</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[#64756e]">
            শেখা নতুন দিগন্ত খুলে দেয়। স্পষ্ট ও উৎসাহজনক পাঠের মাধ্যমে দক্ষতা
            গড়ে তুলুন, ভালো লাগে এমন বিষয় খুঁজুন এবং আত্মবিশ্বাসের সঙ্গে এগিয়ে যান।
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a
              className="rounded-full bg-[#163d35] px-7 py-4 text-sm font-semibold text-white shadow-lg shadow-[#163d35]/10 transition hover:-translate-y-0.5 hover:bg-[#24584b]"
              href="#courses"
            >
              বিষয়গুলো দেখুন <span aria-hidden="true">→</span>
            </a>
            <a
              className="rounded-full border border-[#cad9d0] px-7 py-4 text-sm font-semibold text-[#294a40] transition hover:bg-white"
              href="#approach"
            >
              কীভাবে কাজ করে
            </a>
          </div>
          <div className="mt-12 flex items-center gap-4">
            <div aria-hidden="true" className="flex -space-x-2">
              <span className="flex size-9 items-center justify-center rounded-full border-2 border-[#f5f7f2] bg-[#f3c7a6] text-xs font-bold text-[#70462d]">
                S
              </span>
              <span className="flex size-9 items-center justify-center rounded-full border-2 border-[#f5f7f2] bg-[#dbe9d8] text-xs font-bold text-[#38614f]">
                P
              </span>
              <span className="flex size-9 items-center justify-center rounded-full border-2 border-[#f5f7f2] bg-[#e4dff4] text-xs font-bold text-[#5b4b84]">
                +
              </span>
            </div>
            <p className="text-sm text-[#687870]">
              <span className="font-semibold text-[#294a40]">
                Every learner has potential.
              </span>
              <br />
              Let’s help yours take flight.
            </p>
          </div>
        </div>

        <div
          aria-label="Illustration of a learning plan with three milestones"
          className="relative mx-auto w-full max-w-xl"
          role="img"
        >
          <div className="absolute -left-4 top-12 size-24 rounded-full bg-[#e7b276]/30 blur-2xl" />
          <div className="absolute -right-2 bottom-7 size-32 rounded-full bg-[#a9cdb8]/50 blur-2xl" />
          <div className="relative overflow-hidden rounded-[2rem] bg-[#193f37] p-5 shadow-2xl shadow-[#173c34]/20 sm:p-8">
            <div className="absolute -right-16 -top-20 size-64 rounded-full border border-white/10" />
            <div className="absolute -right-5 -top-9 size-44 rounded-full border border-white/10" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b8d7c6]">
                  Your learning journey
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  One step at a time
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-2 text-xs font-medium text-[#e2f0e8]">
                Keep growing
              </span>
            </div>

            <div className="relative mt-8 rounded-3xl bg-[#f6f7f1] p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#23473c]">
                    This week
                  </p>
                  <p className="mt-1 text-xs text-[#718078]">
                    Small steps add up
                  </p>
                </div>
                <div
                  aria-label="Three of four learning goals complete"
                  className="flex size-14 items-center justify-center rounded-full border-[5px] border-[#dbe9dc] border-t-[#d77c45] text-xs font-bold text-[#23473c]"
                  role="img"
                >
                  3/4
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[#e3f0e6] text-lg text-[#39705b]">
                    ✓
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-[#28463d]">
                      Build the basics
                    </span>
                    <span className="mt-1 block text-xs text-[#829087]">
                      A strong place to start
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-[#54806a]">
                    Done
                  </span>
                </div>
                <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[#f9e9d8] text-lg text-[#a85f37]">
                    ✦
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-[#28463d]">
                      Try a new challenge
                    </span>
                    <span className="mt-1 block text-xs text-[#829087]">
                      Ready when you are
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-[#a85f37]">
                    Next up
                  </span>
                </div>
              </div>
            </div>

            <div className="relative mt-5 flex items-center gap-3 text-sm text-[#deebe2]">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#e3a15e] text-[#193f37]">
                ✦
              </span>
              Progress looks different for everyone. Keep going.
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label="Learning values"
        className="border-y border-[#e4e9e1] bg-white/70"
      >
        <div className="mx-auto grid max-w-7xl gap-6 px-6 py-7 sm:grid-cols-3 lg:px-10">
          {[
            ["নিজের গতিতে শিখুন", "স্পষ্ট পাঠ, তাড়া নেই"],
            ["আত্মবিশ্বাস গড়ুন", "লক্ষণীয় অগ্রগতি"],
            ["কৌতূহল জাগিয়ে রাখুন", "নতুন কিছু জানার সুযোগ"],
          ].map(([title, detail]) => (
            <div
              className="flex items-center justify-center gap-3 text-center sm:justify-start sm:text-left"
              key={title}
            >
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-[#d77c45]"
              />
              <p>
                <span className="block text-sm font-semibold text-[#28463d]">
                  {title}
                </span>
                <span className="mt-1 block text-xs text-[#78877f]">
                  {detail}
                </span>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="approach-title"
        className="bg-[#193f37] text-white"
        id="approach"
      >
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:px-10 lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#e6ab74]">
              আমাদের পদ্ধতি
            </p>
            <h2
              className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl"
              id="approach-title"
            >
              ভালো শেখা আপনাকে পরের ধাপের জন্য প্রস্তুত করে।
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-[#c2d5cb]">
              আমরা বিশ্বাস করি, সহায়তা, কৌতূহল এবং প্রতিটি ছোট সাফল্য উদ্‌যাপনই
              সবচেয়ে ভালো অগ্রগতির পথ তৈরি করে।
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {steps.map((step) => (
              <article
                className="rounded-3xl border border-white/10 bg-white/[0.05] p-5"
                key={step.number}
              >
                <span className="text-sm font-semibold text-[#e6ab74]">
                  {step.number}
                </span>
                <h3 className="mt-8 text-lg font-semibold">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#c2d5cb]">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer
        className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-8 text-sm text-[#718078] lg:flex-row lg:items-center lg:justify-between lg:px-10"
        id="contact"
      >
        <a
          aria-label="SAS Pioneer Education Hub home"
          className="flex items-center gap-3"
          href="#home"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#163d35] text-xs font-bold text-white">
            SAS
          </span>
          <span className="font-semibold text-[#294a40]">
            SAS Pioneer Education Hub
          </span>
        </a>
        <p className="lg:text-center">
          প্রতিটি পদক্ষেপ উদ্‌যাপনের যোগ্য।
        </p>
        <div
          aria-label="Contact options"
          className="flex flex-wrap gap-3"
        >
          <a
            className="rounded-full bg-[#163d35] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#24584b]"
            href="tel:+8801887502818"
          >
            কল করুন
          </a>
          <a
            className="rounded-full border border-[#bdd5c7] bg-white px-5 py-3 text-center text-sm font-semibold text-[#39705b] transition hover:border-[#39705b] hover:bg-[#eef5ef]"
            href="https://wa.me/8801887502818"
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
        </div>
      </footer>
    </main>
  );
}
