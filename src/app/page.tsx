"use client";

import { useState } from "react";
import Link from "next/link";
import { useStudent } from "./components/StudentGate";

const courses = [
  {
    subject: "Mathematics",
    level: "MIDDLE SCHOOL",
    title: "Maths Made Clear",
    description:
      "Build strong foundations in numbers, patterns, and problem-solving.",
    lessons: "12 lessons",
    color: "bg-[#dff2e9] text-[#22634f]",
    mark: "01",
  },
  {
    subject: "English",
    level: "ALL LEVELS",
    title: "English with Confidence",
    description:
      "Grow your reading, writing, and communication skills at your pace.",
    lessons: "16 lessons",
    color: "bg-[#fce9d8] text-[#a8532d]",
    mark: "02",
  },
  {
    subject: "Science",
    level: "MIDDLE SCHOOL",
    title: "Curious About Science",
    description:
      "Explore the world around you through clear ideas and hands-on thinking.",
    lessons: "10 lessons",
    color: "bg-[#e6e9fb] text-[#4856a1]",
    mark: "03",
  },
  {
    subject: "Bangla",
    level: "LANGUAGE & LITERATURE",
    title: "Bangla Language & Literature",
    description:
      "Strengthen Bangla reading, writing, grammar, and appreciation of literature.",
    lessons: "12 lessons",
    color: "bg-[#f8e4e8] text-[#a34c5b]",
    mark: "04",
  },
  {
    subject: "BGS",
    level: "SOCIAL STUDIES",
    title: "Bangladesh & Global Studies",
    description:
      "Explore Bangladesh’s history, culture, geography, society, and global connections.",
    lessons: "12 lessons",
    color: "bg-[#e4edf5] text-[#456680]",
    mark: "05",
  },
  {
    subject: "Islam",
    level: "ISLAMIC STUDIES",
    title: "Islamic Studies",
    description:
      "Explore Islamic beliefs, values, history, and practices with care and understanding.",
    lessons: "12 lessons",
    color: "bg-[#e8f0df] text-[#55713d]",
    mark: "06",
  },
  {
    subject: "ICT",
    level: "DIGITAL SKILLS",
    title: "Information & Communication Technology",
    description:
      "Build digital confidence with technology fundamentals, coding, and online safety.",
    lessons: "12 lessons",
    color: "bg-[#e1eef2] text-[#3e6878]",
    mark: "07",
  },
  {
    subject: "সিলেবাস ও বিবিধ",
    level: "SYLLABUS & RESOURCES",
    title: "সিলেবাস ও বিবিধ",
    description:
      "সিলেবাস, অতিরিক্ত নোট, প্রয়োজনীয় তথ্য ও অন্যান্য শিক্ষাসামগ্রী।",
    lessons: "সিলেবাস, নোট ও অন্যান্য",
    color: "bg-[#f0e9fb] text-[#71519b]",
    mark: "08",
  },
];

const steps = [
  {
    number: "01",
    title: "Find your starting point",
    description:
      "Choose a subject and learning path that feels right for you.",
  },
  {
    number: "02",
    title: "Learn one step at a time",
    description:
      "Work through clear lessons designed to make progress feel achievable.",
  },
  {
    number: "03",
    title: "See how far you’ve come",
    description:
      "Build confidence as new skills turn into lasting understanding.",
  },
];

export default function Home() {
  const student = useStudent();
  const [lockMessage, setLockMessage] = useState("");

  return (
    <main>
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <a
          aria-label="SAS Pioneer Education Hub home"
          className="flex items-center gap-3"
          href="#home"
        >
          <span className="flex size-11 items-center justify-center rounded-2xl bg-[#163d35] text-sm font-bold tracking-wide text-white">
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
          <a className="transition hover:text-[#163d35]" href="#courses">
            Courses
          </a>
          <a className="transition hover:text-[#163d35]" href="#approach">
            Our approach
          </a>
          <a className="transition hover:text-[#163d35]" href="#contact">
            Contact
          </a>
        </nav>

        <a
          className="rounded-full bg-[#163d35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#24584b]"
          href="#courses"
        >
          Start exploring <span aria-hidden="true">→</span>
        </a>
      </header>

      <section
        aria-labelledby="hero-title"
        className="relative mx-auto grid max-w-7xl items-center gap-12 overflow-hidden px-6 pb-20 pt-12 md:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-28"
        id="home"
      >
        <div className="relative z-10">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d7e5dc] bg-white/70 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#39705b]">
            <span className="size-2 rounded-full bg-[#e89b57]" />
            A brighter way to learn
          </p>
          <h1
            className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-[-0.045em] text-[#163d35] sm:text-6xl lg:text-7xl"
            id="hero-title"
          >
            Grow curious.
            <br />
            Go <span className="text-[#d77c45]">further.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[#64756e]">
            Learning should open doors. Find clear, encouraging lessons that
            help you build skills, discover what you love, and move forward with
            confidence.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a
              className="rounded-full bg-[#163d35] px-7 py-4 text-sm font-semibold text-white shadow-lg shadow-[#163d35]/10 transition hover:-translate-y-0.5 hover:bg-[#24584b]"
              href="#courses"
            >
              Explore courses <span aria-hidden="true">→</span>
            </a>
            <a
              className="rounded-full border border-[#cad9d0] px-7 py-4 text-sm font-semibold text-[#294a40] transition hover:bg-white"
              href="#approach"
            >
              How it works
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
            ["Learn at your pace", "Clear lessons, no rush"],
            ["Build real confidence", "Progress you can feel"],
            ["Keep your curiosity", "Make room to explore"],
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
        aria-labelledby="courses-title"
        className="mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-28"
        id="courses"
      >
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66b3c]">
              Find your next step
            </p>
            <h2
              className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#163d35] sm:text-4xl"
              id="courses-title"
            >
              Learning starts with a little curiosity.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-[#687870]">
            Explore a few of the paths we’re building. Each one is designed to
            help you understand more and feel proud of your progress.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {courses.map((course) => {
            const isFree = course.subject === "BGS" || course.subject === "Science";
            const isLocked = !isFree && student?.approved !== true;
            const courseHref = `/lessons/${encodeURIComponent(course.subject)}`;
            const cardContent = (
              <>
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-full px-3 py-1.5 text-[10px] font-bold tracking-[0.13em] ${course.color}`}
                  >
                    {course.subject}
                  </span>
                  {isFree ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700">
                      FREE
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-[#a1aaa3]">
                      {course.mark}
                    </span>
                  )}
                </div>
                <p className="mt-7 text-[10px] font-bold tracking-[0.16em] text-[#87948b]">
                  {course.level}
                </p>
                <h3 className="mt-2 text-xl font-semibold text-[#21443a]">
                  {course.title}
                </h3>
                <p className="mt-3 min-h-12 text-sm leading-6 text-[#718078]">
                  {course.description}
                </p>
                <div className="mt-6 flex items-center justify-between border-t border-[#edf0eb] pt-4">
                  <span className="text-xs font-medium text-[#718078]">
                    {course.lessons}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex size-9 items-center justify-center rounded-full ${
                      isLocked
                        ? "bg-slate-200 text-slate-500"
                        : "bg-[#f1f5f0] text-[#285043] group-hover:bg-[#163d35] group-hover:text-white"
                    }`}
                  >
                    {isLocked ? "🔒" : "↗"}
                  </span>
                </div>
              </>
            );

            return (
              isLocked ? (
                <button
                  type="button"
                  key={course.title}
                  onClick={() =>
                    setLockMessage(
                      "এই ফিচারটি ব্যবহার করতে অ্যাডমিনের অনুমতি প্রয়োজন।",
                    )
                  }
                  aria-label={`লক করা বিষয়: ${course.title}`}
                  className="group w-full cursor-pointer rounded-3xl border border-[#e4e9e1] bg-white p-6 text-left transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#163d35]/[0.06]"
                >
                  {cardContent}
                </button>
              ) : (
                <Link
                  href={courseHref}
                  key={course.title}
                  aria-label={`পাঠ খুলুন: ${course.title}`}
                  className="group block rounded-3xl border border-[#e4e9e1] bg-white p-6 text-left transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#163d35]/[0.06]"
                >
                  {cardContent}
                </Link>
              )
            );
          })}
        </div>
        {lockMessage && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
            onClick={() => setLockMessage("")}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-100 text-xl">
                🔒
              </div>
              <p className="mt-4 text-sm font-semibold leading-6 text-slate-800">
                {lockMessage}
              </p>
              <button
                type="button"
                onClick={() => setLockMessage("")}
                className="mt-5 rounded-lg bg-[#163d35] px-5 py-2.5 text-sm font-semibold text-white"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        )}
      </section>

      <section
        aria-labelledby="approach-title"
        className="bg-[#193f37] text-white"
        id="approach"
      >
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:px-10 lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#e6ab74]">
              Our approach
            </p>
            <h2
              className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl"
              id="approach-title"
            >
              Good learning makes you feel ready for what’s next.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-[#c2d5cb]">
              We believe the best progress comes from feeling supported,
              staying curious, and celebrating the small wins along the way.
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
          Every step forward is worth celebrating.
        </p>
        <div
          aria-label="Contact options"
          className="flex flex-wrap gap-3"
        >
          <a
            className="rounded-full bg-[#163d35] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#24584b]"
            href="tel:+8801887502818"
          >
            Call Now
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
