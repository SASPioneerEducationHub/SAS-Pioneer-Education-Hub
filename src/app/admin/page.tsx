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
  LESSON_FIRESTORE_CONTENT_MAX_BYTES,
  LESSON_IMAGE_MAX_BYTES,
  LESSON_IMAGE_MAX_COUNT,
  LESSON_IMAGES_MAX_TOTAL_BYTES,
  LESSON_IMAGE_SOURCE_MAX_BYTES,
  LESSON_IMAGE_SOURCES_MAX_TOTAL_BYTES,
  LESSON_TEXT_MAX_BYTES,
  type LessonSection,
} from "@/lib/lesson-content";
import {
  DEFAULT_STUDY_CHAPTER,
  ALL_STUDY_CLASSES,
  STUDY_CHAPTERS,
  SYLLABUS_CLASSES,
  getBanglaOrdinal,
  getSubjectLabel,
  getStudySubsections,
  isPrimaryEducationMedalSubject,
  isSyllabusSubject,
  isStudyChapter,
  isStudySubsection,
  SUBJECT_ACCESS_OPTIONS,
  type StudyFieldDefinition,
} from "@/lib/study-subsections";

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
  institutionName?: string;
  studentClass?: string;
  points?: number;
  approved: boolean;
  role?: "free" | "premium";
  packageId?: string;
  accessExpiresAt?: string;
  approvedSubjects?: string[];
};

type ManagedLesson = {
  id: string;
  subject: string;
  module: string;
  section: LessonSection;
  canEditStudy: boolean;
  studyCategory: string;
  studyChapter: number | null;
  title: string;
  isFree: boolean;
};

type EditableStudyLesson = ManagedLesson & {
  studentClass: string;
  studyContent: Record<string, string>;
  contentBn: string;
  contentEn: string;
  imageUrls: string[];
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
    "canEditStudy" in value &&
    typeof value.canEditStudy === "boolean" &&
    "studyCategory" in value &&
    typeof value.studyCategory === "string" &&
    "studyChapter" in value &&
    (typeof value.studyChapter === "number" || value.studyChapter === null) &&
    "title" in value &&
    typeof value.title === "string" &&
    "isFree" in value &&
    typeof value.isFree === "boolean"
  );
}

function isEditableStudyLesson(value: unknown): value is EditableStudyLesson {
  return (
    isManagedLesson(value) &&
    value.section === "study-note" &&
    "studentClass" in value &&
    typeof value.studentClass === "string" &&
    "studyContent" in value &&
    typeof value.studyContent === "object" &&
    value.studyContent !== null &&
    !Array.isArray(value.studyContent) &&
    Object.values(value.studyContent).every(
      (fieldValue) => typeof fieldValue === "string",
    ) &&
    "contentBn" in value &&
    typeof value.contentBn === "string" &&
    "contentEn" in value &&
    typeof value.contentEn === "string" &&
    "imageUrls" in value &&
    Array.isArray(value.imageUrls) &&
    value.imageUrls.every((url) => typeof url === "string")
  );
}

type AdminTab = "approve" | "lesson" | "live" | "exams";

type LiveClassSetting = {
  grade: number;
  gradeLabel: string;
  isLive: boolean;
  isFree: boolean;
  meetLink: string;
  subject: string;
  topic: string;
  scheduleText: string;
};

type ExamSetting = {
  subject: string;
  isLive: boolean;
  isFree: boolean;
  meetLink: string;
  scheduleText: string;
  title: string;
  expiresAt: string | null;
  isResultPublished: boolean;
  resultLink: string;
  resultText: string;
};

type ExamGradeSetting = {
  grade: number;
  subjects: ExamSetting[];
};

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
  const [lessonSubsection, setLessonSubsection] = useState(
    getStudySubsections("Mathematics")[0].id,
  );
  const [lessonScholarshipLevel, setLessonScholarshipLevel] =
    useState<"primary" | "junior">("primary");
  const [lessonScholarshipSubject, setLessonScholarshipSubject] =
    useState("bangla");
  const [lessonChapter, setLessonChapter] = useState(DEFAULT_STUDY_CHAPTER);
  const [lessonStudyContent, setLessonStudyContent] = useState<
    Record<string, string>
  >({});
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
  const [editingLessonId, setEditingLessonId] = useState("");
  const [managedLessons, setManagedLessons] = useState<ManagedLesson[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [updatingLessonId, setUpdatingLessonId] = useState("");
  const [lessonListError, setLessonListError] = useState("");
  const [lessonListMessage, setLessonListMessage] = useState("");
  const [lessonListVersion, setLessonListVersion] = useState(0);
  const [liveClasses, setLiveClasses] = useState<LiveClassSetting[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveSavingGrade, setLiveSavingGrade] = useState<number | null>(null);
  const [liveMessage, setLiveMessage] = useState("");
  const [liveError, setLiveError] = useState("");
  const [examGrades, setExamGrades] = useState<ExamGradeSetting[]>([]);
  const [examLoading, setExamLoading] = useState(false);
  const [examSavingKey, setExamSavingKey] = useState("");
  const [examMessage, setExamMessage] = useState("");
  const [examError, setExamError] = useState("");

  const studySubsections = getStudySubsections(lessonSubject);
  const selectedStudySubsection =
    studySubsections.find((item) => item.id === lessonSubsection) ??
    studySubsections[0];

  const clearStudyEditor = () => {
    setEditingLessonId("");
    setLessonStudyContent({});
    setLessonChapter(DEFAULT_STUDY_CHAPTER);
    setLessonModule("");
    setLessonTitle("");
    setLessonContentBn("");
    setLessonContentEn("");
    setLessonQuestionBank("");
    setLessonNoteImages([]);
    setLessonImageUrls("");
    setLessonIsFree(true);
    setLessonError("");
    setLessonMessage("");
  };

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
          "কমপ্রেস করা ছবির মোট আকার ৭০০ KB ছাড়িয়েছে। কম ছবি ব্যবহার করুন।",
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
        const params = new URLSearchParams({
          studentClass: lessonClass,
          subject: lessonSubject,
        });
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
  }, [
    activeTab,
    authenticated,
    lessonClass,
    lessonSubject,
    lessonListVersion,
  ]);

  useEffect(() => {
    if (!authenticated || activeTab !== "live") return;

    let active = true;
    const loadLiveClasses = async () => {
      setLiveLoading(true);
      setLiveError("");
      setLiveMessage("");
      try {
        const response = await fetch("/api/admin/live", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "লাইভ ক্লাস লোড করা যায়নি।");
        }
        if (!Array.isArray(data.liveClasses)) {
          throw new Error("লাইভ ক্লাসের ডেটা সঠিক নয়।");
        }
        if (active) setLiveClasses(data.liveClasses);
      } catch (error) {
        if (active) {
          setLiveClasses([]);
          setLiveError(
            error instanceof Error
              ? error.message
              : "লাইভ ক্লাস লোড করা যায়নি।",
          );
        }
      } finally {
        if (active) setLiveLoading(false);
      }
    };

    void loadLiveClasses();
    return () => {
      active = false;
    };
  }, [activeTab, authenticated]);

  useEffect(() => {
    if (!authenticated || activeTab !== "exams") return;

    let active = true;
    const loadExams = async () => {
      setExamLoading(true);
      setExamError("");
      setExamMessage("");
      try {
        const response = await fetch("/api/admin/exams", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "পরীক্ষার তথ্য লোড করা যায়নি।");
        }
        if (!Array.isArray(data.grades)) {
          throw new Error("পরীক্ষার ডেটা সঠিক নয়।");
        }
        if (active) setExamGrades(data.grades);
      } catch (error) {
        if (active) {
          setExamGrades([]);
          setExamError(
            error instanceof Error
              ? error.message
              : "পরীক্ষার তথ্য লোড করা যায়নি।",
          );
        }
      } finally {
        if (active) setExamLoading(false);
      }
    };

    void loadExams();
    return () => {
      active = false;
    };
  }, [activeTab, authenticated]);

  const updateLiveClassField = (
    grade: number,
    field:
      | "isLive"
      | "isFree"
      | "meetLink"
      | "subject"
      | "topic"
      | "scheduleText",
    value: boolean | string,
  ) => {
    setLiveClasses((current) =>
      current.map((item) =>
        item.grade === grade ? { ...item, [field]: value } : item,
      ),
    );
  };

  const saveLiveClass = async (liveClass: LiveClassSetting) => {
    setLiveSavingGrade(liveClass.grade);
    setLiveMessage("");
    setLiveError("");
    try {
      const response = await fetch("/api/admin/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(liveClass),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "লাইভ ক্লাস সেভ করা যায়নি।");
      }
      setLiveMessage(data.message || "লাইভ ক্লাস সেভ হয়েছে।");
    } catch (error) {
      setLiveError(
        error instanceof Error
          ? error.message
          : "লাইভ ক্লাস সেভ করা যায়নি।",
      );
    } finally {
      setLiveSavingGrade(null);
    }
  };

  const updateExamField = (
    grade: number,
    subject: string,
    field:
      | "isLive"
      | "isFree"
      | "meetLink"
      | "scheduleText"
      | "title"
      | "isResultPublished"
      | "resultLink"
      | "resultText",
    value: boolean | string,
  ) => {
    setExamGrades((current) =>
      current.map((examGrade) =>
        examGrade.grade === grade
          ? {
              ...examGrade,
              subjects: examGrade.subjects.map((exam) =>
                exam.subject === subject ? { ...exam, [field]: value } : exam,
              ),
            }
          : examGrade,
      ),
    );
  };

  const saveExam = async (grade: number, exam: ExamSetting) => {
    const key = `${grade}-${exam.subject}`;
    setExamSavingKey(key);
    setExamMessage("");
    setExamError("");
    try {
      const response = await fetch("/api/admin/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grade, ...exam }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "পরীক্ষা সেভ করা যায়নি।");
      }
      setExamMessage(data.message || "পরীক্ষার সেটিংস সেভ হয়েছে।");
    } catch (error) {
      setExamError(
        error instanceof Error
          ? error.message
          : "পরীক্ষা সেভ করা যায়নি।",
      );
    } finally {
      setExamSavingKey("");
    }
  };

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

  const updateApproval = async (
    student: Student,
    approved: boolean,
    packageId?: string,
    approvedSubjects?: string[],
  ) => {
    setUpdatingId(student.id);
    setAuthError("");

    try {
      const response = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: student.id,
          approved,
          packageId,
          approvedSubjects,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setAuthError(data.error || "Approved status পরিবর্তন করা যায়নি।");
        return;
      }

      setStudents((current) =>
        current.map((item) =>
          item.id === student.id
            ? {
                ...item,
                approved,
                packageId: approved ? packageId || item.packageId : undefined,
                approvedSubjects: approved
                  ? approvedSubjects || item.approvedSubjects || []
                  : [],
                accessExpiresAt:
                  typeof data.accessExpiresAt === "string"
                    ? data.accessExpiresAt
                    : undefined,
              }
            : item,
        ),
      );
    } catch {
      setAuthError("Approved status পরিবর্তন করা যায়নি।");
    } finally {
      setUpdatingId("");
    }
  };

  const updateStudentRole = async (student: Student, role: "free" | "premium") => {
    setUpdatingId(student.id);
    setAuthError("");
    try {
      const response = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: student.id, role }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setAuthError(data.error || "শিক্ষার্থী role পরিবর্তন করা যায়নি।");
        return;
      }
      setStudents((current) =>
        current.map((item) => item.id === student.id ? { ...item, role } : item),
      );
    } catch {
      setAuthError("শিক্ষার্থী role পরিবর্তন করা যায়নি।");
    } finally {
      setUpdatingId("");
    }
  };

  const rejectStudent = async (student: Student) => {
    setUpdatingId(student.id);
    setAuthError("");
    try {
      const response = await fetch("/api/admin/students", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: student.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setAuthError(data.error || "শিক্ষার্থী রিজেক্ট করা যায়নি।");
        return;
      }
      setStudents((current) =>
        current.filter((item) => item.id !== student.id),
      );
    } catch {
      setAuthError("শিক্ষার্থী রিজেক্ট করা যায়নি।");
    } finally {
      setUpdatingId("");
    }
  };

  const handleSaveLesson = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingLesson(true);
    setLessonMessage("");
    setLessonError("");

    try {
      if (lessonSection === "study-note") {
        const encoder = new TextEncoder();
        const textBytes =
          encoder.encode(lessonContentBn).length +
          encoder.encode(lessonContentEn).length +
          encoder.encode(JSON.stringify(lessonStudyContent)).length;
        const imageBytes = lessonNoteImages.reduce(
          (total, image) => total + image.byteLength,
          0,
        );
        if (textBytes + imageBytes > LESSON_FIRESTORE_CONTENT_MAX_BYTES) {
          setLessonError(
            "ছবি সর্বোচ্চ ৭০০ KB এবং লেখা-ছবির মোট কনটেন্ট ৭৮০ KB-এর মধ্যে রাখুন।",
          );
          return;
        }
      }

      const formData = new FormData();
      formData.set(
        "studentClass",
        isPrimaryEducationMedalSubject(lessonSubject)
          ? "Class 3"
          : lessonClass,
      );
      formData.set("subject", lessonSubject);
      formData.set("section", lessonSection);
      formData.set("module", lessonModule);
      formData.set("title", lessonTitle);
      formData.set(
        "isFree",
        String(lessonSubject.toLowerCase() !== "english" && lessonIsFree),
      );
      if (lessonSection === "study-note") {
        formData.set("studyCategory", lessonSubsection);
        formData.set("studyChapter", String(lessonChapter));
        formData.set("studyContent", JSON.stringify(lessonStudyContent));
        formData.set("contentBn", lessonContentBn);
        formData.set("contentEn", lessonContentEn);
        formData.set("imageUrls", lessonImageUrls);
        formData.set(
          "imageDataUrls",
          JSON.stringify(lessonNoteImages.map((image) => image.dataUrl)),
        );
      } else {
        formData.set("studyCategory", lessonSubsection);
        formData.set("studyChapter", String(lessonChapter));
        formData.set("questionBank", lessonQuestionBank);
      }
      if (editingLessonId) formData.set("id", editingLessonId);

      const response = await fetch("/api/admin/lessons", {
        method: editingLessonId ? "PUT" : "POST",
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
      setLessonStudyContent({});
      setLessonContentBn("");
      setLessonContentEn("");
      setLessonQuestionBank("");
      setLessonNoteImages([]);
      setLessonImageUrls("");
      setEditingLessonId("");
      setLessonMessage(
        editingLessonId
          ? "Study সাব-সেকশনের কনটেন্ট আপডেট হয়েছে।"
          : "কনটেন্ট ও ছবি Firestore-এ সেভ হয়েছে।",
      );
      setLessonListVersion((version) => version + 1);
    } catch {
      setLessonError("সার্ভারের সংযোগে সমস্যা হয়েছে। Lesson সেভ করা যায়নি।");
    } finally {
      setSavingLesson(false);
    }
  };

  const handleEditStudyLesson = async (lessonId: string) => {
    setLessonError("");
    setLessonMessage("");
    try {
      const params = new URLSearchParams({ id: lessonId });
      const response = await fetch(`/api/admin/lessons?${params}`, {
        cache: "no-store",
      });
      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("lesson" in payload)
      ) {
        throw new Error("সম্পাদনার জন্য কনটেন্ট লোড করা যায়নি।");
      }
      const lesson = payload.lesson;
      if (!response.ok || !isEditableStudyLesson(lesson)) {
        throw new Error(
          "Study কনটেন্টের তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।",
        );
      }

      setEditingLessonId(lesson.id);
      setLessonClass(lesson.studentClass);
      setLessonSubject(lesson.subject);
      setLessonSection("study-note");
      if (lesson.subject === "বৃত্তি") {
        const scholarshipCategory = lesson.studyCategory.startsWith("junior-")
          ? "junior"
          : "primary";
        const scholarshipSubject = lesson.studyCategory.replace(
          /^(primary|junior)-/,
          "",
        );
        setLessonScholarshipLevel(scholarshipCategory);
        setLessonScholarshipSubject(scholarshipSubject);
      }
      setLessonSubsection(
        isStudySubsection(lesson.subject, lesson.studyCategory)
          ? lesson.studyCategory
          : getStudySubsections(lesson.subject)[0].id,
      );
      setLessonChapter(
        isStudyChapter(lesson.studyChapter)
          ? lesson.studyChapter
          : DEFAULT_STUDY_CHAPTER,
      );
      setLessonModule(lesson.module);
      setLessonTitle(lesson.title);
      setLessonStudyContent(lesson.studyContent);
      setLessonContentBn(lesson.contentBn);
      setLessonContentEn(lesson.contentEn);
      const dataUrls = lesson.imageUrls.filter((url) =>
        url.startsWith("data:image/"),
      );
      setLessonNoteImages(
        dataUrls.map((dataUrl, index) => {
          const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
          const padding = base64.endsWith("==")
            ? 2
            : base64.endsWith("=")
              ? 1
              : 0;
          const byteLength = Math.floor((base64.length * 3) / 4) - padding;
          return {
            name: `সংরক্ষিত ছবি ${index + 1}`,
            dataUrl,
            byteLength,
            sourceBytes: byteLength,
          };
        }),
      );
      setLessonImageUrls(
        lesson.imageUrls.filter((url) => !url.startsWith("data:image/")).join("\n"),
      );
      setLessonIsFree(lesson.isFree);
      setLessonMessage("Study কনটেন্ট সম্পাদনার জন্য লোড হয়েছে।");
      setActiveTab("lesson");
    } catch (error) {
      setLessonError(
        error instanceof Error
          ? error.message
          : "Study কনটেন্ট লোড করা যায়নি।",
      );
    }
  };

  const handleDeleteStudyLesson = async (lessonId: string) => {
    if (!window.confirm("এই Study কনটেন্টটি মুছে ফেলতে চান?")) return;
    setUpdatingLessonId(lessonId);
    setLessonListError("");
    setLessonListMessage("");
    try {
      const response = await fetch("/api/admin/lessons", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lessonId }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setLessonListError(data.error || "Study কনটেন্ট মুছে ফেলা যায়নি।");
        return;
      }
      setLessonListMessage("Study কনটেন্ট মুছে ফেলা হয়েছে।");
      setLessonListVersion((version) => version + 1);
      if (editingLessonId === lessonId) clearStudyEditor();
    } catch {
      setLessonListError("সার্ভারের সংযোগে সমস্যা হয়েছে। কনটেন্ট মুছতে পারেনি।");
    } finally {
      setUpdatingLessonId("");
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

  const isPrimaryEducationMedal =
    isPrimaryEducationMedalSubject(lessonSubject);
  const visibleManagedLessons = managedLessons.filter((lesson) => {
    if (
      lesson.subject !== lessonSubject ||
      lesson.section !== lessonSection
    ) {
      return false;
    }
    if (lessonSection === "question-bank") {
      return (
        lessonSubject !== "বৃত্তি" ||
        lesson.studyCategory === lessonSubsection
      );
    }
    return (
      (lesson.studyCategory === lessonSubsection ||
        lesson.studyCategory === "legacy") &&
      (isPrimaryEducationMedal ||
        (lesson.studyChapter ?? DEFAULT_STUDY_CHAPTER) === lessonChapter)
    );
  });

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
          <button
            type="button"
            onClick={() => setActiveTab("live")}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${
              activeTab === "live"
                ? "border-red-600 text-red-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            লাইভ ক্লাস
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("exams")}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${
              activeTab === "exams"
                ? "border-red-600 text-red-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            আমার পরীক্ষাসমূহ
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
                    <th className="px-4 py-3">প্রতিষ্ঠান</th>
                    <th className="px-4 py-3">শ্রেণি</th>
                    <th className="px-4 py-3">AI ভূমিকা</th>
                    <th className="px-4 py-3">বর্তমান স্ট্যাটাস</th>
                    <th className="px-4 py-3">প্যাকেজ সময়</th>
                    <th className="px-4 py-3">অনুমোদিত সাবজেক্ট</th>
                    <th className="px-4 py-3">পরিবর্তন</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 font-medium">{student.name || "-"}</td>
                      <td className="px-4 py-3">{student.roll || "-"}</td>
                      <td className="px-4 py-3">{student.institutionName || "-"}</td>
                      <td className="px-4 py-3">{student.studentClass || "-"}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`${student.name || "শিক্ষার্থী"} role`}
                          value={student.role === "premium" ? "premium" : "free"}
                          disabled={updatingId === student.id}
                          onChange={(event) =>
                            updateStudentRole(
                              student,
                              event.target.value === "premium" ? "premium" : "free",
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                        >
                          <option value="free">Free</option>
                          <option value="premium">Premium (ম্যানুয়াল)</option>
                        </select>
                      </td>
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
                        {student.accessExpiresAt && (
                          <span className="ml-2 block mt-1 text-[11px] text-slate-500">
                            মেয়াদ: {new Date(student.accessExpiresAt).toLocaleString("bn-BD")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex min-w-[360px] flex-wrap gap-1.5">
                          {[
                            ["3-months", "৩ মাস"],
                            ["6-months", "৬ মাস"],
                            ["1-year", "১ বছর"],
                            ["3-years", "৩ বছর"],
                            ["5-years", "৫ বছর"],
                          ].map(([packageId, label]) => (
                            <button
                              key={packageId}
                              type="button"
                              onClick={() =>
                                updateApproval(
                                  student,
                                  true,
                                  packageId,
                                  student.approvedSubjects || [],
                                )
                              }
                              disabled={updatingId === student.id}
                              className={`rounded-full border px-2.5 py-1.5 text-[11px] font-semibold ${
                                student.packageId === packageId
                                  ? "border-[#163d35] bg-[#163d35] text-white"
                                  : "border-slate-200 bg-white text-slate-700"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="grid min-w-[280px] grid-cols-2 gap-1.5">
                          {SUBJECT_ACCESS_OPTIONS.map((subject) => {
                            const selected =
                              student.approvedSubjects?.includes(subject) === true;
                            return (
                              <label
                                key={subject}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] ${
                                  selected
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                    : "border-slate-200 bg-white text-slate-700"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  disabled={updatingId === student.id}
                                  onChange={() => {
                                    const current = student.approvedSubjects || [];
                                    const next = selected
                                      ? current.filter((item) => item !== subject)
                                      : [...current, subject];
                                    updateApproval(student, true, student.packageId, next);
                                  }}
                                />
                                {getSubjectLabel(subject)}
                              </label>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {student.approved ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateApproval(student, false)
                            }
                            disabled={updatingId === student.id}
                            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            Revoke
                          </button>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateApproval(
                                  student,
                                  true,
                                  undefined,
                                  student.approvedSubjects || [],
                                )
                              }
                              disabled={updatingId === student.id}
                              className="rounded-lg bg-green-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectStudent(student)}
                              disabled={updatingId === student.id}
                              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                            >
                              রিজেক্ট
                            </button>
                          </div>
                        )}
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
            <h2 className="text-lg font-bold text-slate-900">
              {editingLessonId
                ? "Study সাব-সেকশন সম্পাদনা"
                : "নতুন Lesson যোগ করুন"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              লেখা ও সীমিত আকারের কমপ্রেস করা ছবি Firestore-এ সেভ হবে; Firebase
              Storage bucket প্রয়োজন নেই।
            </p>

            <form onSubmit={handleSaveLesson} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {!isPrimaryEducationMedalSubject(lessonSubject) && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    শ্রেণি
                  </label>
                  <select
                    value={lessonClass}
                    onChange={(event) => setLessonClass(event.target.value)}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="All Classes">সব শ্রেণি (প্রথম–দ্বাদশ)</option>
                    <option value="Class 1">প্রথম শ্রেণি</option>
                    <option value="Class 2">দ্বিতীয় শ্রেণি</option>
                    <option value="Class 3">তৃতীয় শ্রেণি</option>
                    <option value="Class 4">চতুর্থ শ্রেণি</option>
                    <option value="Class 5">পঞ্চম শ্রেণি</option>
                    <option value="Class 6">ষষ্ঠ শ্রেণি</option>
                    <option value="Class 7">সপ্তম শ্রেণি</option>
                    <option value="Class 8">অষ্টম শ্রেণি</option>
                    <option value="Class 9">নবম শ্রেণি</option>
                    <option value="Class 10">দশম শ্রেণি</option>
                    <option value="Class 11">একাদশ শ্রেণি</option>
                    <option value="Class 12">দ্বাদশ শ্রেণি</option>
                  </select>
                </div>
                )}

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    বিষয়
                  </label>
                  <select
                    value={lessonSubject}
                    onChange={(event) => {
                      const subject = event.target.value;
                      setLessonSubject(subject);
                      if (subject === "বৃত্তি") {
                        setLessonScholarshipLevel("primary");
                        setLessonScholarshipSubject("bangla");
                        setLessonSubsection("primary-bangla");
                      } else {
                        setLessonSubsection(getStudySubsections(subject)[0].id);
                      }
                      if (subject === "নোটিশ") setLessonSection("study-note");
                      if (isPrimaryEducationMedalSubject(subject)) {
                        setLessonClass("Class 3");
                        setLessonSection("study-note");
                      }
                      clearStudyEditor();
                      if (subject.toLowerCase() === "english") {
                        setLessonIsFree(false);
                      }
                    }}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="নোটিশ">নোটিশ</option>
                    <option value="Bangla">বাংলা</option>
                    <option value="English">ইংরেজি</option>
                    <option value="Mathematics">গণিত</option>
                    <option value="BGS">বাওবি</option>
                    <option value="Science">বিজ্ঞান</option>
                    <option value="Islam">ধর্ম</option>
                    <option value="ICT">আইসিটি</option>
                    <option value="বাংলাদেশের সংস্কৃতি">বাংলাদেশের সংস্কৃতি</option>
                    <option value="খোলাধুলা">খোলাধুলা</option>
                    <option value="আমার কারিগরি শিক্ষা">আমার কারিগরি শিক্ষা</option>
                    <option value="আনন্দময় শিক্ষা">আনন্দময় শিক্ষা</option>
                    <option value="বৃত্তি">বৃত্তি</option>
                    <option value="প্রাথমিক শিক্ষা পদক">প্রাথমিক শিক্ষা পদক</option>
                    <option value="আমার পরীক্ষাসমূহ">আমার পরীক্ষাসমূহ</option>
                    <option value="সিলেবাস ও অন্যান্য">সিলেবাস ও অন্যান্য</option>
                  </select>
                </div>
              </div>

              {lessonSubject !== "নোটিশ" && (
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
                        if (section !== lessonSection) clearStudyEditor();
                        setLessonSection(section);
                      }
                    }}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <option value="study-note">স্টাডি নোট (Study Note)</option>
                    <option value="question-bank">প্রশ্ন ব্যাংক (Question Bank)</option>
                  </select>
                </div>
              )}

              {(lessonSection === "study-note" ||
                lessonSection === "question-bank") &&
                lessonSubject !== "নোটিশ" && (
                <div>
                  {lessonSubject === "বৃত্তি" ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          বৃত্তির ধরণ
                        </label>
                        <select
                          value={lessonScholarshipLevel}
                          onChange={(event) => {
                            const level = event.target.value as "primary" | "junior";
                            setLessonScholarshipLevel(level);
                            setLessonSubsection(`${level}-${lessonScholarshipSubject}`);
                            setLessonStudyContent({});
                            setLessonChapter(DEFAULT_STUDY_CHAPTER);
                          }}
                          className="w-full rounded-lg border px-3 py-2.5 text-sm"
                        >
                          <option value="primary">প্রাথমিক বৃত্তি</option>
                          <option value="junior">জুনিয়ন বৃত্তি</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          বৃত্তির বিষয়
                        </label>
                        <select
                          value={lessonScholarshipSubject}
                          onChange={(event) => {
                            const subject = event.target.value;
                            setLessonScholarshipSubject(subject);
                            setLessonSubsection(`${lessonScholarshipLevel}-${subject}`);
                            setLessonStudyContent({});
                            setLessonChapter(DEFAULT_STUDY_CHAPTER);
                          }}
                          className="w-full rounded-lg border px-3 py-2.5 text-sm"
                        >
                          <option value="bangla">বাংলা</option>
                          <option value="english">ইংরেজি</option>
                          <option value="mathematics">গণিত</option>
                          <option value="bgs">বাওবি</option>
                          <option value="science">বিজ্ঞান</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <>
                      <label className="mb-1 block text-sm font-medium text-slate-700">
                        Study সাব-সেকশন
                      </label>
                      <select
                        value={lessonSubsection}
                        onChange={(event) => {
                          setLessonSubsection(event.target.value);
                          setLessonStudyContent({});
                          setLessonChapter(DEFAULT_STUDY_CHAPTER);
                        }}
                        className="w-full rounded-lg border px-3 py-2.5 text-sm"
                      >
                        {studySubsections.map((subsection) => (
                          <option key={subsection.id} value={subsection.id}>
                            {subsection.label}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              )}

              {lessonSection === "study-note" && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    {isSyllabusSubject(lessonSubject) ? "শ্রেণি" : "অধ্যায়"}
                  </label>
                  <select
                    value={lessonChapter}
                    onChange={(event) =>
                      setLessonChapter(Number(event.target.value))
                    }
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    {isSyllabusSubject(lessonSubject)
                      ? (
                        <>
                          <option value={ALL_STUDY_CLASSES}>সব শ্রেণি (প্রথম–দ্বাদশ)</option>
                          {SYLLABUS_CLASSES.map((classNumber) => (
                            <option key={classNumber} value={classNumber}>
                              {getBanglaOrdinal(classNumber)} শ্রেণি
                            </option>
                          ))}
                        </>
                      )
                      : STUDY_CHAPTERS.map((chapter) => (
                          <option key={chapter} value={chapter}>
                            অধ্যায় {chapter} / Chapter {chapter}
                          </option>
                        ))}
                  </select>
                </div>
              )}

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
                  {selectedStudySubsection?.fields.map(
                    (field: StudyFieldDefinition) => (
                      <div key={field.key}>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          {field.label}
                        </label>
                        {field.type === "select" ? (
                          <select
                            value={lessonStudyContent[field.key] || ""}
                            onChange={(event) =>
                              setLessonStudyContent((current) => ({
                                ...current,
                                [field.key]: event.target.value,
                              }))
                            }
                            className="w-full rounded-lg border px-3 py-2.5 text-sm"
                          >
                            <option value="">নির্বাচন করুন</option>
                            {field.options?.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        ) : field.type === "text" ? (
                          <input
                            type="text"
                            value={lessonStudyContent[field.key] || ""}
                            onChange={(event) =>
                              setLessonStudyContent((current) => ({
                                ...current,
                                [field.key]: event.target.value,
                              }))
                            }
                            maxLength={LESSON_TEXT_MAX_BYTES}
                            placeholder={field.placeholder}
                            className="w-full rounded-lg border px-3 py-2.5 text-sm"
                          />
                        ) : (
                          <textarea
                            value={lessonStudyContent[field.key] || ""}
                            onChange={(event) =>
                              setLessonStudyContent((current) => ({
                                ...current,
                                [field.key]: event.target.value,
                              }))
                            }
                            rows={field.key === "answer" ? 5 : 3}
                            maxLength={LESSON_TEXT_MAX_BYTES}
                            placeholder={field.placeholder}
                            className="w-full resize-y rounded-lg border px-3 py-2.5 text-sm"
                          />
                        )}
                      </div>
                    ),
                  )}
                  {lessonSubsection === "matching" && (
                    <p className="text-xs text-slate-500">
                      অন্তত একটি বাম-ডান জোড়া পূরণ করুন; প্রতিটি জোড়ার দুই পাশই
                      দিতে হবে।
                    </p>
                  )}
                  {[
                    {
                      label: "বাংলা স্টাডি নোট",
                      value: lessonContentBn,
                      setValue: setLessonContentBn,
                    },
                    {
                      label: "ইংরেজি স্টাডি নোট",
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
                      ছবির সম্মিলিত সীমা ৭০০ KB; লেখা ও ছবির মোট কনটেন্ট ৭৮০ KB
                      এবং পুরো Firestore document সর্বোচ্চ ৮০০ KB।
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
                      প্রতিটি ১২৮ KB ও মোট ৭০০ KB-এর মধ্যে। Firebase Storage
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
                    : editingLessonId
                      ? "Study কনটেন্ট আপডেট করুন"
                      : "Lesson সেভ করুন"}
              </button>
              {editingLessonId && (
                <button
                  type="button"
                  onClick={() => {
                    clearStudyEditor();
                    setLessonModule("");
                    setLessonTitle("");
                  }}
                  className="ml-2 rounded-lg border px-5 py-2.5 text-sm font-semibold text-slate-700"
                >
                  সম্পাদনা বাতিল
                </button>
              )}
            </form>

            <section className="mt-10 border-t pt-6">
              <h3 className="text-base font-bold text-slate-900">
                নির্বাচিত বিষয় ও সাব-সেকশনের কনটেন্ট
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                এখানে নির্বাচিত শ্রেণি, বিষয় ও Study সাব-সেকশনের কনটেন্ট
                সম্পাদনা বা মুছতে পারবেন। Free/Locked access এখান থেকে নিয়ন্ত্রণ
                করা যাবে; ইংরেজি সবসময় Locked / Premium থাকবে।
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
              ) : visibleManagedLessons.length === 0 ? (
                <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                  নির্বাচিত Study সাব-সেকশনে কোনো Lesson পাওয়া যায়নি।
                </p>
              ) : (
                <ul className="mt-4 divide-y rounded-lg border">
                  {visibleManagedLessons.map((lesson) => {
                    const isEnglish =
                      lesson.subject.toLowerCase() === "english";
                    const categoryLabel =
                      lesson.studyCategory === "legacy"
                        ? "পুরোনো নোট"
                        : getStudySubsections(lesson.subject).find(
                            (subsection) =>
                              subsection.id === lesson.studyCategory,
                          )?.label;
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
                            {getSubjectLabel(lesson.subject)} · {lesson.module} ·{" "}
                            {lesson.section === "study-note"
                              ? lesson.subject === "নোটিশ"
                                ? `নোটিশ · ${categoryLabel || "পুরোনো নোট"}`
                                : lesson.subject === "প্রাথমিক শিক্ষা পদক"
                                  ? `প্রাথমিক শিক্ষা পদক · ${categoryLabel || "সাধারণ"}`
                                  : `স্টাডি · ${categoryLabel || "পুরোনো নোট"} · ${
                                      isSyllabusSubject(lesson.subject)
                                        ? `${getBanglaOrdinal(lesson.studyChapter ?? DEFAULT_STUDY_CHAPTER)} শ্রেণি`
                                        : `অধ্যায় ${lesson.studyChapter ?? DEFAULT_STUDY_CHAPTER}`
                                    }`
                              : "প্রশ্ন ব্যাংক"}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          {lesson.section === "study-note" &&
                            lesson.canEditStudy && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleEditStudyLesson(lesson.id)
                                }
                                disabled={updatingLessonId === lesson.id}
                                className="rounded-lg border px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
                              >
                                সম্পাদনা
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDeleteStudyLesson(lesson.id)
                                }
                                disabled={updatingLessonId === lesson.id}
                                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                              >
                                মুছুন
                              </button>
                            </>
                          )}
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

        {activeTab === "live" && (
          <section className="mt-6 rounded-2xl border bg-white p-5 sm:p-7">
            <h2 className="text-lg font-bold text-slate-900">
              লাইভ ক্লাস পরিচালনা
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              প্রতিটি শ্রেণির Google Meet লিংক, বিষয়, টপিক ও সময় সেট করুন।
              লাইভ স্ট্যাটাস চালু হলে শিক্ষার্থী পেজে Meet বাটন সক্রিয় হবে।
            </p>

            {liveMessage && (
              <p className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                {liveMessage}
              </p>
            )}
            {liveError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {liveError}
              </p>
            )}

            {liveLoading ? (
              <p className="mt-5 text-sm text-slate-600">
                লাইভ ক্লাসের সেটিংস লোড হচ্ছে...
              </p>
            ) : (
              <div className="mt-5 grid gap-4 lg:grid-cols-2">
                {liveClasses.map((liveClass) => (
                  <article
                    key={liveClass.grade}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-bold text-slate-900">
                        {liveClass.gradeLabel}
                      </h3>
                      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={liveClass.isLive}
                          onChange={(event) =>
                            updateLiveClassField(
                              liveClass.grade,
                              "isLive",
                              event.target.checked,
                            )
                          }
                          className="size-4 accent-red-600"
                        />
                        লাইভ
                      </label>
                    </div>

                    <div className="mt-4 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateLiveClassField(
                              liveClass.grade,
                              "isFree",
                              true,
                            )
                          }
                          className={`rounded-lg border px-3 py-2.5 text-sm font-semibold ${
                            liveClass.isFree
                              ? "border-green-600 bg-green-50 text-green-700"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          Free
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateLiveClassField(
                              liveClass.grade,
                              "isFree",
                              false,
                            )
                          }
                          className={`rounded-lg border px-3 py-2.5 text-sm font-semibold ${
                            !liveClass.isFree
                              ? "border-amber-600 bg-amber-50 text-amber-800"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          Locked / Premium
                        </button>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Google Meet লিংক
                        </label>
                        <input
                          type="url"
                          value={liveClass.meetLink}
                          onChange={(event) =>
                            updateLiveClassField(
                              liveClass.grade,
                              "meetLink",
                              event.target.value,
                            )
                          }
                          placeholder="https://meet.google.com/xxx-yyyy-zzz"
                          className="w-full rounded-lg border px-3 py-2 text-sm"
                        />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-600">
                            বিষয়
                          </label>
                          <input
                            type="text"
                            value={liveClass.subject}
                            onChange={(event) =>
                              updateLiveClassField(
                                liveClass.grade,
                                "subject",
                                event.target.value,
                              )
                            }
                            placeholder="যেমন: গণিত"
                            className="w-full rounded-lg border px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-600">
                            নির্ধারিত সময়
                          </label>
                          <input
                            type="text"
                            value={liveClass.scheduleText}
                            onChange={(event) =>
                              updateLiveClassField(
                                liveClass.grade,
                                "scheduleText",
                                event.target.value,
                              )
                            }
                            placeholder="যেমন: আজ বিকেল ৫টা"
                            className="w-full rounded-lg border px-3 py-2 text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          পাঠের টপিক
                        </label>
                        <input
                          type="text"
                          value={liveClass.topic}
                          onChange={(event) =>
                            updateLiveClassField(
                              liveClass.grade,
                              "topic",
                              event.target.value,
                            )
                          }
                          placeholder="আজকের পাঠের বিষয়"
                          className="w-full rounded-lg border px-3 py-2 text-sm"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void saveLiveClass(liveClass)}
                        disabled={liveSavingGrade === liveClass.grade}
                        className="w-full rounded-lg bg-[#163d35] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {liveSavingGrade === liveClass.grade
                          ? "সেভ হচ্ছে..."
                          : "সেটিংস সেভ করুন"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "exams" && (
          <section className="mt-6 rounded-2xl border bg-white p-5 sm:p-7">
            <h2 className="text-lg font-bold text-slate-900">
              পরীক্ষার লাইভ পরিচালনা
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              প্রতিটি শ্রেণি ও বিষয়ভিত্তিক পরীক্ষা চালু করুন। লাইভ সক্রিয় করলে
              পরীক্ষা স্বয়ংক্রিয়ভাবে ২৪ ঘণ্টা পর বন্ধ হবে।
            </p>

            {examMessage && (
              <p className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                {examMessage}
              </p>
            )}
            {examError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {examError}
              </p>
            )}

            {examLoading ? (
              <p className="mt-5 text-sm text-slate-600">
                পরীক্ষার সেটিংস লোড হচ্ছে...
              </p>
            ) : (
              <div className="mt-5 space-y-5">
                {examGrades.map((examGrade) => (
                  <article
                    key={examGrade.grade}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <h3 className="font-bold text-slate-900">
                      {getBanglaOrdinal(examGrade.grade)} শ্রেণি
                    </h3>
                    <div className="mt-4 grid gap-3 lg:grid-cols-2">
                      {examGrade.subjects.map((exam) => (
                        <div
                          key={exam.subject}
                          className="rounded-xl border border-slate-200 p-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-semibold text-slate-800">
                              {exam.subject}
                            </p>
                            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={exam.isLive}
                                onChange={(event) =>
                                  updateExamField(
                                    examGrade.grade,
                                    exam.subject,
                                    "isLive",
                                    event.target.checked,
                                  )
                                }
                                className="size-4 accent-red-600"
                              />
                              লাইভ
                            </label>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateExamField(
                                  examGrade.grade,
                                  exam.subject,
                                  "isFree",
                                  true,
                                )
                              }
                              className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                                exam.isFree
                                  ? "border-green-600 bg-green-50 text-green-700"
                                  : "border-slate-200 text-slate-600"
                              }`}
                            >
                              Free
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateExamField(
                                  examGrade.grade,
                                  exam.subject,
                                  "isFree",
                                  false,
                                )
                              }
                              className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                                !exam.isFree
                                  ? "border-amber-600 bg-amber-50 text-amber-800"
                                  : "border-slate-200 text-slate-600"
                              }`}
                            >
                              Locked / Premium
                            </button>
                          </div>

                          <div className="mt-3 space-y-2">
                            <input
                              type="text"
                              value={exam.title}
                              onChange={(event) =>
                                updateExamField(
                                  examGrade.grade,
                                  exam.subject,
                                  "title",
                                  event.target.value,
                                )
                              }
                              placeholder="পরীক্ষার নাম"
                              className="w-full rounded-lg border px-3 py-2 text-sm"
                            />
                            <input
                              type="url"
                              value={exam.meetLink}
                              onChange={(event) =>
                                updateExamField(
                                  examGrade.grade,
                                  exam.subject,
                                  "meetLink",
                                  event.target.value,
                                )
                              }
                              placeholder="https://meet.google.com/xxx-yyyy-zzz"
                              className="w-full rounded-lg border px-3 py-2 text-sm"
                            />
                            <input
                              type="text"
                              value={exam.scheduleText}
                              onChange={(event) =>
                                updateExamField(
                                  examGrade.grade,
                                  exam.subject,
                                  "scheduleText",
                                  event.target.value,
                                )
                              }
                              placeholder="নির্ধারিত সময়"
                              className="w-full rounded-lg border px-3 py-2 text-sm"
                            />
                            <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                              <label className="flex items-center gap-2 text-xs font-semibold text-green-800">
                                <input
                                  type="checkbox"
                                  checked={exam.isResultPublished}
                                  onChange={(event) =>
                                    updateExamField(
                                      examGrade.grade,
                                      exam.subject,
                                      "isResultPublished",
                                      event.target.checked,
                                    )
                                  }
                                  className="size-4 accent-green-700"
                                />
                                ফলাফল প্রকাশ করুন
                              </label>
                              <input
                                type="url"
                                value={exam.resultLink}
                                onChange={(event) =>
                                  updateExamField(
                                    examGrade.grade,
                                    exam.subject,
                                    "resultLink",
                                    event.target.value,
                                  )
                                }
                                placeholder="ফলাফলের লিংক (Google Sheet/PDF)"
                                className="mt-2 w-full rounded-lg border px-3 py-2 text-sm"
                              />
                              <textarea
                                value={exam.resultText}
                                onChange={(event) =>
                                  updateExamField(
                                    examGrade.grade,
                                    exam.subject,
                                    "resultText",
                                    event.target.value,
                                  )
                                }
                                rows={3}
                                placeholder="ফলাফল সংক্রান্ত নোট বা তথ্য"
                                className="mt-2 w-full resize-y rounded-lg border px-3 py-2 text-sm"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void saveExam(examGrade.grade, exam)
                              }
                              disabled={
                                examSavingKey ===
                                `${examGrade.grade}-${exam.subject}`
                              }
                              className="w-full rounded-lg bg-[#163d35] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {examSavingKey ===
                              `${examGrade.grade}-${exam.subject}`
                                ? "সেভ হচ্ছে..."
                                : "পরীক্ষা সেভ করুন"}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
