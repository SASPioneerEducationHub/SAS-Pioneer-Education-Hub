"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  LESSON_IMAGE_MAX_BYTES,
  LESSON_IMAGE_MAX_COUNT,
  LESSON_IMAGES_MAX_TOTAL_BYTES,
  LESSON_IMAGE_SOURCE_MAX_BYTES,
  LESSON_IMAGE_SOURCES_MAX_TOTAL_BYTES,
  LESSON_TEXT_MAX_BYTES,
  type LessonSection,
} from "@/lib/lesson-content";

type NoteImage = {
  name: string;
  dataUrl: string;
  byteLength: number;
  sourceBytes: number;
};

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("কমপ্রেস করা ছবিটি পড়া যায়নি।"));
      }
    };
    reader.onerror = () => reject(new Error("কমপ্রেস করা ছবিটি পড়া যায়নি।"));
    reader.readAsDataURL(blob);
  });
}

async function compressNoteImage(file: File): Promise<NoteImage> {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const initialScale = Math.min(
      1,
      1600 / Math.max(image.width, image.height),
    );
    let scale = initialScale;
    let quality = 0.82;

    for (let attempt = 0; attempt < 12; attempt += 1) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("ছবি কমপ্রেস করা যাচ্ছে না।");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality),
      );
      if (blob && blob.size <= LESSON_IMAGE_MAX_BYTES) {
        return {
          name: file.name,
          dataUrl: await blobToDataUrl(blob),
          byteLength: blob.size,
          sourceBytes: file.size,
        };
      }

      if (attempt % 2 === 0) {
        scale *= 0.8;
      } else {
        quality = Math.max(0.4, quality - 0.1);
      }
    }

    throw new Error(
      `${file.name} ছবিটি ১২৮ KB-এর মধ্যে কমপ্রেস করা যায়নি। ছোট ছবি বা URL ব্যবহার করুন।`,
    );
  } finally {
    image.close();
  }
}

type Student = {
  id: string;
  name?: string;
  roll?: string;
  studentClass?: string;
  points?: number;
  approved: boolean;
};

type ManagedLesson = {
  id: string;
  subject: string;
  module: string;
  section: LessonSection;
  title: string;
  isFree: boolean;
};

function isManagedLesson(value: unknown): value is ManagedLesson {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "subject" in value &&
    typeof value.subject === "string" &&
    "module" in value &&
    typeof value.module === "string" &&
    "section" in value &&
    (value.section === "study-note" || value.section === "question-bank") &&
    "title" in value &&
    typeof value.title === "string" &&
    "isFree" in value &&
    typeof value.isFree === "boolean"
  );
}

type AdminTab = "approve" | "lesson";

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [activeTab, setActiveTab] = useState<AdminTab>("approve");
  const [lessonClass, setLessonClass] = useState("Class 5");
  const [lessonSubject, setLessonSubject] = useState("Mathematics");
  const [lessonSection, setLessonSection] =
    useState<LessonSection>("study-note");
  const [lessonModule, setLessonModule] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonContentBn, setLessonContentBn] = useState("");
  const [lessonContentEn, setLessonContentEn] = useState("");
  const [lessonQuestionBank, setLessonQuestionBank] = useState("");
  const [lessonNoteImages, setLessonNoteImages] = useState<NoteImage[]>([]);
  const [compressingImages, setCompressingImages] = useState(false);
  const [lessonImageUrls, setLessonImageUrls] = useState("");
  const [lessonIsFree, setLessonIsFree] = useState(true);
  const [savingLesson, setSavingLesson] = useState(false);
  const [lessonMessage, setLessonMessage] = useState("");
  const [lessonError, setLessonError] = useState("");
  const [managedLessons, setManagedLessons] = useState<ManagedLesson[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [updatingLessonId, setUpdatingLessonId] = useState("");
  const [lessonListError, setLessonListError] = useState("");
  const [lessonListMessage, setLessonListMessage] = useState("");
  const [lessonListVersion, setLessonListVersion] = useState(0);

  const handleTextUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    setText: Dispatch<SetStateAction<string>>,
    label: string,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!/\.(txt|md)$/i.test(file.name)) {
      setLessonError("শুধু .txt অথবা .md ফাইল আপলোড করুন।");
      return;
    }
    if (file.size > LESSON_TEXT_MAX_BYTES) {
      setLessonError("প্রতিটি লেখা ফাইল ৫১২ KB-এর মধ্যে হতে হবে।");
      return;
    }

    try {
      const text = await file.text();
      if (!text.trim()) {
        setLessonError("নির্বাচিত ফাইলে কোনো লেখা পাওয়া যায়নি।");
        return;
      }

      setText(text);
      setLessonError("");
      setLessonMessage(
        `${label} ফাইলের লেখা যোগ হয়েছে। সংরক্ষণ করতে Lesson সেভ করুন।`,
      );
    } catch (error) {
      console.error(`Failed to read ${label} upload:`, error);
      setLessonError(`${label} ফাইলটি পড়া যায়নি। আবার চেষ্টা করুন।`);
    }
  };

  const handleNoteImageSelection = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (selected.length === 0) return;

    setCompressingImages(true);
    try {
      if (
        selected.some(
          (file) =>
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            file.size === 0 ||
            file.size > LESSON_IMAGE_SOURCE_MAX_BYTES,
        )
      ) {
        throw new Error("শুধু JPG, PNG বা WEBP ছবি (প্রতিটি সর্বোচ্চ ৮ MB) দিন।");
      }

      const urlCount = lessonImageUrls
        .split(/\r?\n/)
        .filter((url) => url.trim()).length;
      const sourceBytes =
        lessonNoteImages.reduce((total, image) => total + image.sourceBytes, 0) +
        selected.reduce((total, file) => total + file.size, 0);
      if (
        lessonNoteImages.length + selected.length + urlCount >
          LESSON_IMAGE_MAX_COUNT ||
        sourceBytes > LESSON_IMAGE_SOURCES_MAX_TOTAL_BYTES
      ) {
        throw new Error(
          "সর্বোচ্চ ১০টি ছবি এবং মূল ছবির মোট আকার ২০ MB পর্যন্ত হতে পারবে।",
        );
      }

      const compressed: NoteImage[] = [];
      for (const file of selected) {
        compressed.push(await compressNoteImage(file));
      }
      const combined = [...lessonNoteImages, ...compressed];
      if (
        combined.reduce((total, image) => total + image.byteLength, 0) >
        LESSON_IMAGES_MAX_TOTAL_BYTES
      ) {
        throw new Error(
          "কমপ্রেস করা ছবির মোট আকার ২৫৬ KB ছাড়িয়েছে। কম ছবি ব্যবহার করুন।",
        );
      }

      setLessonNoteImages(combined);
      setLessonError("");
      setLessonMessage("ছবি কমপ্রেস হয়েছে এবং সেভের জন্য প্রস্তুত।");
    } catch (error) {
      console.error("Failed to compress note image:", error);
      setLessonError(
        error instanceof Error ? error.message : "ছবি কমপ্রেস করা যায়নি।",
      );
    } finally {
      setCompressingImages(false);
    }
  };

  const loadStudents = async () => {
    setLoadingStudents(true);
    setAuthError("");
    try {
      const response = await fetch("/api/admin/students", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setAuthError(data.error || "শিক্ষার্থী তালিকা লোড করা যায়নি।");
        setStudents([]);
        return;
      }

      setStudents(data.students);
    } catch {
      setAuthError("শিক্ষার্থী তালিকা লোড করা যায়নি।");
    } finally {
      setLoadingStudents(false);
    }
  };

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      try {
        const response = await fetch("/api/admin/auth", { cache: "no-store" });
        const data = await response.json();
        if (!active) return;

        setAuthenticated(data.authenticated === true);
        if (data.authenticated === true) await loadStudents();
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setCheckingAuth(false);
      }
    };

    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authenticated || activeTab !== "lesson") return;

    let active = true;
    const loadLessons = async () => {
      setLoadingLessons(true);
      setLessonListError("");
      setLessonListMessage("");
      try {
        const params = new URLSearchParams({ studentClass: lessonClass });
        const response = await fetch(`/api/admin/lessons?${params}`, {
          cache: "no-store",
        });
        const text = await response.text();
        if (!text.trim()) {
          throw new Error("সার্ভার থেকে পাঠের কোনো তথ্য পাওয়া যায়নি।");
        }

        let data: unknown;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error("সার্ভার থেকে সঠিক পাঠের তথ্য পাওয়া যায়নি।");
        }

        const payload =
          typeof data === "object" && data !== null
            ? (data as { error?: unknown; lessons?: unknown })
            : {};

        if (!response.ok) {
          throw new Error(
            typeof payload.error === "string"
              ? payload.error
              : "Lesson তালিকা লোড করা যায়নি।",
          );
        }
        if (
          !Array.isArray(payload.lessons) ||
          !payload.lessons.every(isManagedLesson)
        ) {
          throw new Error("সার্ভার থেকে সঠিক পাঠের তথ্য পাওয়া যায়নি।");
        }

        if (active) setManagedLessons(payload.lessons);
      } catch (error) {
        if (!active) return;
        setManagedLessons([]);
        setLessonListError(
          error instanceof Error
            ? error.message
            : "Lesson তালিকা লোড করা যায়নি।",
        );
      } finally {
        if (active) setLoadingLessons(false);
      }
    };

    void loadLessons();
    return () => {
      active = false;
    };
  }, [activeTab, authenticated, lessonClass, lessonListVersion]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");

    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setAuthError(data.error || "পাসওয়ার্ড সঠিক নয়।");
        return;
      }

      setPassword("");
      setAuthenticated(true);
      await loadStudents();
    } catch {
      setAuthError("সার্ভারের সংযোগে সমস্যা হয়েছে।");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setStudents([]);
  };

  const updateApproval = async (student: Student, approved: boolean) => {
    setUpdatingId(student.id);
    setAuthError("");

    try {
      const response = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: student.id, approved }),
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setAuthError(data.error || "Approved status পরিবর্তন করা যায়নি।");
        return;
      }

      setStudents((current) =>
        current.map((item) =>
          item.id === student.id ? { ...item, approved } : item,
        ),
      );
    } catch {
      setAuthError("Approved status পরিবর্তন করা যায়নি।");
    } finally {
      setUpdatingId("");
    }
  };

  const handleAddLesson = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingLesson(true);
    setLessonMessage("");
    setLessonError("");

    try {
      const formData = new FormData();
      formData.set("studentClass", lessonClass);
      formData.set("subject", lessonSubject);
      formData.set("section", lessonSection);
      formData.set("module", lessonModule);
      formData.set("title", lessonTitle);
      formData.set(
        "isFree",
        String(lessonSubject.toLowerCase() !== "english" && lessonIsFree),
      );
      if (lessonSection === "study-note") {
        formData.set("contentBn", lessonContentBn);
        formData.set("contentEn", lessonContentEn);
        formData.set("imageUrls", lessonImageUrls);
        formData.set(
          "imageDataUrls",
          JSON.stringify(lessonNoteImages.map((image) => image.dataUrl)),
        );
      } else {
        formData.set("questionBank", lessonQuestionBank);
      }

      const response = await fetch("/api/admin/lessons", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setLessonError(data.error || "Lesson সেভ করা যায়নি।");
        return;
      }

      setLessonModule("");
      setLessonTitle("");
      setLessonContentBn("");
      setLessonContentEn("");
      setLessonQuestionBank("");
      setLessonNoteImages([]);
      setLessonImageUrls("");
      setLessonMessage("কনটেন্ট ও ছবি Firestore-এ সেভ হয়েছে।");
      setLessonListVersion((version) => version + 1);
    } catch {
      setLessonError("সার্ভারের সংযোগে সমস্যা হয়েছে। Lesson সেভ করা যায়নি।");
    } finally {
      setSavingLesson(false);
    }
  };

  const updateLessonAccess = async (lesson: ManagedLesson) => {
    const isFree = !lesson.isFree;
    setUpdatingLessonId(lesson.id);
    setLessonListError("");
    setLessonListMessage("");

    try {
      const response = await fetch("/api/admin/lessons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lesson.id, isFree }),
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setLessonListError(data.error || "Lesson access status পরিবর্তন করা যায়নি।");
        return;
      }

      setManagedLessons((current) =>
        current.map((item) =>
          item.id === lesson.id ? { ...item, isFree: data.isFree === true } : item,
        ),
      );
      setLessonListMessage("Lesson access status পরিবর্তন হয়েছে।");
    } catch {
      setLessonListError("সার্ভারের সংযোগে সমস্যা হয়েছে। Status পরিবর্তন করা যায়নি।");
    } finally {
      setUpdatingLessonId("");
    }
  };

  if (checkingAuth) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-slate-600">অ্যাডমিন সেশন যাচাই করা হচ্ছে...</p>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm space-y-4"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#39705b]">
              SAS Pioneer
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">Admin Login</h1>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              অ্যাডমিন পাসওয়ার্ড
            </label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm"
              autoComplete="current-password"
              required
            />
          </div>

          {authError && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">
              {authError}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-[#163d35] px-4 py-2.5 text-sm font-semibold text-white"
          >
            প্রবেশ করুন
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#39705b]">
              Admin Panel
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">শিক্ষার্থীরা</h1>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-lg border bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            লগ আউট
          </button>
        </header>

        <div className="mt-6 flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("approve")}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${
              activeTab === "approve"
                ? "border-[#163d35] text-[#163d35]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Approve Students
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("lesson");
              setLessonMessage("");
              setLessonError("");
            }}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${
              activeTab === "lesson"
                ? "border-[#163d35] text-[#163d35]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Add Lesson
          </button>
        </div>

        {activeTab === "approve" && authError && (
          <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {authError}
          </p>
        )}

        {activeTab === "approve" && <div className="mt-6 overflow-hidden rounded-2xl border bg-white">
          {loadingStudents ? (
            <p className="p-6 text-sm text-slate-600">তালিকা লোড হচ্ছে...</p>
          ) : students.length === 0 ? (
            <p className="p-6 text-sm text-slate-600">কোনো শিক্ষার্থী পাওয়া যায়নি।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">নাম</th>
                    <th className="px-4 py-3">রোল</th>
                    <th className="px-4 py-3">শ্রেণি</th>
                    <th className="px-4 py-3">বর্তমান স্ট্যাটাস</th>
                    <th className="px-4 py-3">পরিবর্তন</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 font-medium">{student.name || "-"}</td>
                      <td className="px-4 py-3">{student.roll || "-"}</td>
                      <td className="px-4 py-3">{student.studentClass || "-"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            student.approved
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {student.approved ? "Approved" : "Not approved"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateApproval(student, !student.approved)
                          }
                          disabled={updatingId === student.id}
                          className={`rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                            student.approved
                              ? "bg-red-600 hover:bg-red-700"
                              : "bg-green-600 hover:bg-green-700"
                          }`}
                        >
                          {updatingId === student.id
                            ? "হচ্ছে..."
                            : student.approved
                              ? "Revoke"
                              : "Approve"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>}

        {activeTab === "lesson" && (
          <section className="mt-6 rounded-2xl border bg-white p-5 sm:p-7">
            <h2 className="text-lg font-bold text-slate-900">নতুন Lesson যোগ করুন</h2>
            <p className="mt-1 text-sm text-slate-600">
              লেখা ও সীমিত আকারের কমপ্রেস করা ছবি Firestore-এ সেভ হবে; Firebase
              Storage bucket প্রয়োজন নেই।
            </p>

            <form onSubmit={handleAddLesson} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    শ্রেণি
                  </label>
                  <select
                    value={lessonClass}
                    onChange={(event) => setLessonClass(event.target.value)}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="Class 3">Class 3</option>
                    <option value="Class 4">Class 4</option>
                    <option value="Class 5">Class 5</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    বিষয়
                  </label>
                  <select
                    value={lessonSubject}
                    onChange={(event) => {
                      const subject = event.target.value;
                      setLessonSubject(subject);
                      if (subject.toLowerCase() === "english") {
                        setLessonIsFree(false);
                      }
                    }}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option>Mathematics</option>
                    <option>English</option>
                    <option>Science</option>
                    <option>Bangla</option>
                    <option>BGS</option>
                    <option>Islam</option>
                    <option>ICT</option>
                    <option>সিলেবাস ও বিবিধ</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  সেকশন
                </label>
                <select
                  value={lessonSection}
                  onChange={(event) => {
                    const section = event.target.value;
                    if (
                      section === "study-note" ||
                      section === "question-bank"
                    ) {
                      setLessonSection(section);
                    }
                  }}
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                >
                  <option value="study-note">স্টাডি নোট (Study Note)</option>
                  <option value="question-bank">প্রশ্ন ব্যাংক (Question Bank)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  মডিউল / অধ্যায়
                </label>
                <input
                  type="text"
                  value={lessonModule}
                  onChange={(event) => setLessonModule(event.target.value)}
                  maxLength={160}
                  placeholder="যেমন: মডিউল ১ — সংখ্যা"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  পাঠ / মডিউলের শিরোনাম
                </label>
                <input
                  type="text"
                  value={lessonTitle}
                  onChange={(event) => setLessonTitle(event.target.value)}
                  maxLength={160}
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  required
                />
              </div>

              {lessonSection === "study-note" ? (
                <>
                  {[
                    {
                      label: "বাংলা স্টাডি নোট",
                      value: lessonContentBn,
                      setValue: setLessonContentBn,
                    },
                    {
                      label: "English study note",
                      value: lessonContentEn,
                      setValue: setLessonContentEn,
                    },
                  ].map(({ label, value, setValue }) => (
                    <div key={label}>
                      <label className="mb-1 block text-sm font-medium text-slate-700">
                        {label}
                      </label>
                      <textarea
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        rows={6}
                        maxLength={LESSON_TEXT_MAX_BYTES}
                        className="w-full resize-y rounded-lg border px-3 py-2.5 text-sm"
                        placeholder={`${label} লিখুন অথবা .txt/.md ফাইল আপলোড করুন (সর্বোচ্চ ৫১২ KB)`}
                      />
                      <input
                        type="file"
                        accept=".txt,.md,text/plain,text/markdown"
                        aria-label={`${label} ফাইল আপলোড`}
                        onChange={(event) =>
                          void handleTextUpload(event, setValue, label)
                        }
                        className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:bg-slate-50 file:px-3 file:py-2"
                      />
                    </div>
                  ))}

                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      নোটের ছবি (JPG / PNG / WEBP)
                    </label>
                    <p className="mb-2 text-xs text-slate-500">
                      স্টাডি নোটের লেখা ও কমপ্রেস করা ছবির সম্মিলিত সীমা ৭০০ KB।
                    </p>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                      multiple
                      disabled={compressingImages}
                      onChange={(event) =>
                        void handleNoteImageSelection(event)
                      }
                      className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:bg-slate-50 file:px-3 file:py-2"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      সর্বোচ্চ ১০টি ছবি (মূল ছবি প্রতিটি ৮ MB), কমপ্রেসের পর
                      প্রতিটি ১২৮ KB ও মোট ২৫৬ KB-এর মধ্যে। Firebase Storage
                      ছাড়াই Firestore-এ সেভ হবে।
                    </p>
                    {compressingImages && (
                      <p className="mt-2 text-sm text-slate-600">
                        ছবিগুলো কমপ্রেস হচ্ছে...
                      </p>
                    )}
                    {lessonNoteImages.length > 0 && (
                      <ul className="mt-2 space-y-1 text-sm text-slate-600">
                        {lessonNoteImages.map((image, index) => (
                          <li
                            key={`${image.name}-${index}`}
                            className="flex items-center justify-between gap-3"
                          >
                            <span className="truncate">
                              {image.name} ({Math.ceil(image.byteLength / 1024)} KB)
                            </span>
                            <button
                              type="button"
                              disabled={compressingImages}
                              onClick={() =>
                                setLessonNoteImages((current) =>
                                  current.filter(
                                    (_, itemIndex) => itemIndex !== index,
                                  ),
                                )
                              }
                              className="shrink-0 text-red-700 hover:underline"
                            >
                              সরান
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      ছবির URL (প্রতি লাইনে একটি, HTTPS)
                    </label>
                    <textarea
                      value={lessonImageUrls}
                      onChange={(event) =>
                        setLessonImageUrls(event.target.value)
                      }
                      rows={3}
                      className="w-full resize-y rounded-lg border px-3 py-2.5 text-sm"
                      placeholder="https://example.com/note-image.png"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    প্রশ্ন ব্যাংকের প্রশ্ন
                  </label>
                  <textarea
                    value={lessonQuestionBank}
                    onChange={(event) =>
                      setLessonQuestionBank(event.target.value)
                    }
                    rows={8}
                    maxLength={LESSON_TEXT_MAX_BYTES}
                    className="w-full resize-y rounded-lg border px-3 py-2.5 text-sm"
                    placeholder="শুধু প্রশ্ন লিখুন অথবা .txt/.md ফাইল আপলোড করুন (সর্বোচ্চ ৫১২ KB)"
                  />
                  <input
                    type="file"
                    accept=".txt,.md,text/plain,text/markdown"
                    aria-label="প্রশ্ন ব্যাংকের ফাইল আপলোড"
                    onChange={(event) =>
                      void handleTextUpload(
                        event,
                        setLessonQuestionBank,
                        "প্রশ্ন ব্যাংক",
                      )
                    }
                    className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:bg-slate-50 file:px-3 file:py-2"
                  />
                </div>
              )}

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-700">
                  অ্যাক্সেস স্ট্যাটাস
                </legend>
                <div className="flex flex-wrap gap-3">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 text-sm">
                    <input
                      type="radio"
                      name="lesson-access"
                      checked={lessonIsFree}
                      disabled={lessonSubject.toLowerCase() === "english"}
                      onChange={() => setLessonIsFree(true)}
                    />
                    Free
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 text-sm">
                    <input
                      type="radio"
                      name="lesson-access"
                      checked={!lessonIsFree}
                      onChange={() => setLessonIsFree(false)}
                    />
                    Locked / Premium
                  </label>
                </div>
              </fieldset>

              {lessonError && (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {lessonError}
                </p>
              )}
              {lessonMessage && (
                <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                  {lessonMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={savingLesson || compressingImages}
                className="rounded-lg bg-[#163d35] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#24584b] disabled:opacity-50"
              >
                {compressingImages
                  ? "ছবি কমপ্রেস হচ্ছে..."
                  : savingLesson
                    ? "সেভ হচ্ছে..."
                    : "Lesson সেভ করুন"}
              </button>
            </form>

            <section className="mt-10 border-t pt-6">
              <h3 className="text-base font-bold text-slate-900">
                বিদ্যমান Lesson-এর access status
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                নির্বাচিত শ্রেণির পাঠগুলো Free বা Locked / Premium করুন।
                English সবসময় Locked / Premium থাকবে।
              </p>

              {lessonListError && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {lessonListError}
                </p>
              )}
              {lessonListMessage && (
                <p className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                  {lessonListMessage}
                </p>
              )}

              {loadingLessons ? (
                <p className="mt-4 text-sm text-slate-600">
                  Lesson তালিকা লোড হচ্ছে...
                </p>
              ) : managedLessons.length === 0 ? (
                <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                  এই শ্রেণিতে কোনো Lesson পাওয়া যায়নি।
                </p>
              ) : (
                <ul className="mt-4 divide-y rounded-lg border">
                  {managedLessons.map((lesson) => {
                    const isEnglish =
                      lesson.subject.toLowerCase() === "english";
                    return (
                      <li
                        key={lesson.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {lesson.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {lesson.subject} · {lesson.module} ·{" "}
                            {lesson.section === "study-note"
                              ? "স্টাডি নোট"
                              : "প্রশ্ন ব্যাংক"}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              lesson.isFree
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {lesson.isFree ? "FREE" : "LOCKED / PREMIUM"}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateLessonAccess(lesson)}
                            disabled={isEnglish || updatingLessonId === lesson.id}
                            className="rounded-lg border px-3 py-2 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {updatingLessonId === lesson.id
                              ? "হচ্ছে..."
                              : isEnglish
                                ? "Always locked"
                                : lesson.isFree
                                  ? "Lock"
                                  : "Make Free"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </section>
        )}
      </div>
    </main>
  );
}
