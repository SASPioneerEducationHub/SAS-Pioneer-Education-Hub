export type StudyFieldDefinition = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "textarea" | "select";
  options?: string[];
};

export type StudySubsectionDefinition = {
  id: string;
  label: string;
  fields: StudyFieldDefinition[];
};

export const STUDY_CHAPTERS = Array.from({ length: 17 }, (_, index) => index + 1);
export const SYLLABUS_CLASSES = Array.from({ length: 12 }, (_, index) => index + 1);
export const ALL_CLASSES = "All Classes";
export const ALL_STUDY_CLASSES = 0;
export const DEFAULT_STUDY_CHAPTER = 1;
export const PRIMARY_EDUCATION_MEDAL_SUBJECT = "প্রাথমিক শিক্ষা পদক";
export const PRIMARY_EDUCATION_MEDAL_GRADES = [3, 4, 5] as const;

export function isPrimaryEducationMedalSubject(subject: string): boolean {
  return subject.trim() === PRIMARY_EDUCATION_MEDAL_SUBJECT;
}

export const SUBJECT_ACCESS_OPTIONS = [
  "Bangla",
  "English",
  "Mathematics",
  "BGS",
  "Science",
  "Islam",
  "ICT",
  "বাংলাদেশের সংস্কৃতি",
  "খোলাধুলা",
  "আমার কারিগরি শিক্ষা",
  "আনন্দময় শিক্ষা",
  "বৃত্তি",
  "প্রাথমিক শিক্ষা পদক",
  "আমার পরীক্ষাসমূহ",
] as const;

export function getSubjectAccessKey(subject: string): string {
  const normalized = subject.trim();
  const aliases: Record<string, string> = {
    বাংলা: "Bangla",
    ইংরেজি: "English",
    গণিত: "Mathematics",
    বাওবি: "BGS",
    বিজ্ঞান: "Science",
    আইসিটি: "ICT",
    ধর্ম: "Islam",
  };
  return aliases[normalized] || normalized;
}

export function isPublicSubject(subject: string): boolean {
  const key = getSubjectAccessKey(subject).toLowerCase();
  return (
    key === "নোটিশ" ||
    key === "বিবিধ" ||
    key === "সিলেবাস ও অন্যান্য" ||
    key === "সিলেবাস ও বিবিধ" ||
    key === "সিবলেবাস ও অন্যান্য"
  );
}

export function isSubjectApproved(
  student: Record<string, unknown> | null | undefined,
  subject: string,
): boolean {
  if (isPublicSubject(subject)) return true;
  if (!student || student.approved !== true) return false;

  const expiresAt =
    typeof student.accessExpiresAt === "string"
      ? Date.parse(student.accessExpiresAt)
      : Number.NaN;
  if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) return false;

  if (!Array.isArray(student.subjectApprovals)) return false;
  const key = getSubjectAccessKey(subject);
  return student.subjectApprovals.some(
    (approvedSubject) =>
      typeof approvedSubject === "string" &&
      getSubjectAccessKey(approvedSubject) === key,
  );
}

export function getStudentGrade(studentClass: string): number | null {
  const match = /^Class\s*(\d+)$/i.exec(studentClass.trim());
  if (!match) return null;
  const grade = Number(match[1]);
  return Number.isInteger(grade) && grade >= 1 && grade <= 12 ? grade : null;
}

export function isSyllabusSubject(subject: string): boolean {
  const normalized = subject.trim().toLowerCase();
  return (
    normalized === "সিলেবাস ও বিবিধ" ||
    normalized === "সিলেবাস ও অন্যান্য" ||
    normalized === "সিবলেবাস ও অন্যান্য"
  );
}

export function getBanglaOrdinal(value: number): string {
  const names = [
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
  return names[value - 1] || String(value);
}

export const EXAM_SUBJECTS = [
  "বাংলা",
  "ইংরেজি",
  "গণিত",
  "বাওবি",
  "বিজ্ঞান",
  "আইসিটি",
  "ধর্ম",
] as const;

export function isExamSubject(subject: string): boolean {
  return subject.trim() === "আমার পরীক্ষাসমূহ";
}

export function getSubjectLabel(subject: string): string {
  const labels: Record<string, string> = {
    Mathematics: "গণিত",
    English: "ইংরেজি",
    Science: "বিজ্ঞান",
    Bangla: "বাংলা",
    BGS: "বাওবি",
    Islam: "ধর্ম",
    ICT: "আইসিটি",
    "বৃত্তি": "বৃত্তি",
    "প্রাথমিক শিক্ষা পদক": "প্রাথমিক শিক্ষা পদক",
    "নোটিশ": "নোটিশ",
    "বাংলাদেশের সংস্কৃতি": "বাংলাদেশের সংস্কৃতি",
    "খোলাধুলা": "খোলাধুলা",
    "আমার কারিগরি শিক্ষা": "আমার কারিগরি শিক্ষা",
    "আনন্দময় শিক্ষা": "আনন্দময় শিক্ষা",
    "সিলেবাস ও অন্যান্য": "সিলেবাস ও অন্যান্য",
    "সিবলেবাস ও অন্যান্য": "সিবলেবাস ও অন্যান্য",
    "আমার পরীক্ষাসমূহ": "আমার পরীক্ষাসমূহ",
    "সিলেবাস ও বিবিধ": "সিলেবাস ও বিবিধ",
  };
  return labels[subject] || subject;
}

export function isStudyChapter(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= STUDY_CHAPTERS[0] &&
    value <= STUDY_CHAPTERS[STUDY_CHAPTERS.length - 1]
  );
}

const field = (
  key: string,
  label: string,
  placeholder?: string,
  type: StudyFieldDefinition["type"] = "textarea",
  options?: string[],
): StudyFieldDefinition => ({ key, label, placeholder, type, options });

const mcqFields = [
  field("question", "প্রশ্ন", "প্রশ্ন লিখুন"),
  field("optionA", "অপশন A", "অপশন A লিখুন", "text"),
  field("optionB", "অপশন B", "অপশন B লিখুন", "text"),
  field("optionC", "অপশন C", "অপশন C লিখুন", "text"),
  field("optionD", "অপশন D", "অপশন D লিখুন", "text"),
  field("answer", "সঠিক উত্তর", "সঠিক অপশন নির্বাচন করুন", "select", [
    "A",
    "B",
    "C",
    "D",
  ]),
];

const generalSubsections: StudySubsectionDefinition[] = [
  { id: "mcq", label: "MCQ", fields: mcqFields },
  {
    id: "fill-blanks",
    label: "শূন্যস্থান",
    fields: [
      field("question", "বাক্য / শূন্যস্থান", "শূন্যস্থানসহ বাক্য লিখুন"),
      field("answer", "উত্তর", "সঠিক উত্তর লিখুন"),
    ],
  },
  {
    id: "true-false",
    label: "সত্য/মিথ্যা",
    fields: [
      field("statement", "বিবৃতি", "বিবৃতিটি লিখুন"),
      field("answer", "উত্তর", "উত্তর নির্বাচন করুন", "select", [
        "সত্য",
        "মিথ্যা",
      ]),
    ],
  },
  {
    id: "matching",
    label: "মিলকরণ",
    fields: [
      field("left1", "বাম পাশ ১", "প্রথম বাম পাশের বিষয়", "text"),
      field("right1", "ডান পাশ ১", "প্রথম ডান পাশের মিল", "text"),
      field("left2", "বাম পাশ ২", "দ্বিতীয় বাম পাশের বিষয়", "text"),
      field("right2", "ডান পাশ ২", "দ্বিতীয় ডান পাশের মিল", "text"),
      field("left3", "বাম পাশ ৩", "তৃতীয় বাম পাশের বিষয়", "text"),
      field("right3", "ডান পাশ ৩", "তৃতীয় ডান পাশের মিল", "text"),
      field("left4", "বাম পাশ ৪", "চতুর্থ বাম পাশের বিষয়", "text"),
      field("right4", "ডান পাশ ৪", "চতুর্থ ডান পাশের মিল", "text"),
    ],
  },
  {
    id: "short-questions",
    label: "ছোট প্রশ্ন",
    fields: [
      field("question", "প্রশ্ন", "ছোট প্রশ্ন লিখুন"),
      field("answer", "উত্তর", "উত্তর লিখুন"),
    ],
  },
  {
    id: "long-questions",
    label: "বড় প্রশ্ন",
    fields: [
      field("question", "প্রশ্ন", "বড় প্রশ্ন লিখুন"),
      field("answer", "উত্তর", "বিস্তারিত উত্তর লিখুন"),
    ],
  },
];

const banglaSubsections: StudySubsectionDefinition[] = [
  {
    id: "word-meaning",
    label: "শব্দার্থ",
    fields: [
      field("word", "শব্দ", "শব্দ লিখুন", "text"),
      field("meaning", "অর্থ", "শব্দের অর্থ লিখুন"),
    ],
  },
  {
    id: "sentence-making",
    label: "বাক্যরচনা",
    fields: [
      field("word", "শব্দ / বিষয়", "যে শব্দ বা বিষয় দিয়ে বাক্য লিখবেন", "text"),
      field("sentence", "বাক্য", "বাক্য লিখুন"),
    ],
  },
  generalSubsections[0],
  generalSubsections[1],
  {
    id: "antonyms",
    label: "বিপরীত শব্দ",
    fields: [
      field("word", "শব্দ", "শব্দ লিখুন", "text"),
      field("answer", "বিপরীত শব্দ", "বিপরীত শব্দ লিখুন", "text"),
    ],
  },
  {
    id: "synonyms",
    label: "সমার্থক শব্দ",
    fields: [
      field("word", "শব্দ", "শব্দ লিখুন", "text"),
      field("answer", "সমার্থক শব্দ", "সমার্থক শব্দ লিখুন", "text"),
    ],
  },
  {
    id: "one-word",
    label: "এক কথায় প্রকাশ",
    fields: [
      field("description", "বাক্য / বর্ণনা", "বাক্য বা বর্ণনা লিখুন"),
      field("answer", "এক কথায় প্রকাশ", "উত্তর লিখুন", "text"),
    ],
  },
  {
    id: "punctuation",
    label: "বিরাম চিহ্ন",
    fields: [
      field("text", "বিরাম চিহ্ন ছাড়া লেখা", "লেখাটি লিখুন"),
      field("correctedText", "সঠিক বিরাম চিহ্নসহ লেখা", "সংশোধিত লেখা লিখুন"),
    ],
  },
  {
    id: "letter-application",
    label: "পত্র/দরখাস্ত",
    fields: [
      field("recipient", "প্রাপক / বিষয়", "প্রাপক বা বিষয় লিখুন", "text"),
      field("body", "পত্র / দরখাস্ত", "সম্পূর্ণ পত্র বা দরখাস্ত লিখুন"),
    ],
  },
  generalSubsections[2],
  generalSubsections[4],
  generalSubsections[5],
];

const englishSubsections: StudySubsectionDefinition[] = [
  {
    id: "seen-passage",
    label: "Seen Passage",
    fields: [
      field("passage", "Passage", "Seen passage লিখুন"),
      field("questions", "Questions", "প্রশ্নগুলো লিখুন"),
      field("answers", "Answers", "উত্তরগুলো লিখুন"),
    ],
  },
  {
    id: "unseen-passage",
    label: "Unseen Passage",
    fields: [
      field("passage", "Passage", "Unseen passage লিখুন"),
      field("questions", "Questions", "প্রশ্নগুলো লিখুন"),
      field("answers", "Answers", "উত্তরগুলো লিখুন"),
    ],
  },
  {
    id: "rearrange",
    label: "Rearrange",
    fields: [
      field("items", "বাক্যের অংশ", "প্রতিটি অংশ আলাদা লাইনে লিখুন"),
      field("answer", "সঠিক ক্রম", "সঠিক বাক্য লিখুন"),
    ],
  },
  {
    id: "article",
    label: "Article",
    fields: [
      field("question", "বাক্য / প্রশ্ন", "Article-সহ বাক্য বা প্রশ্ন লিখুন"),
      field("answer", "উত্তর", "সঠিক উত্তর লিখুন"),
    ],
  },
  {
    id: "right-form-verbs",
    label: "Right Form of Verbs",
    fields: [
      field("sentence", "বাক্য", "শূন্যস্থানসহ বাক্য লিখুন"),
      field("answer", "সঠিক verb", "সঠিক verb লিখুন", "text"),
    ],
  },
  {
    id: "wh-question",
    label: "WH-question",
    fields: [
      field("answerSentence", "উত্তরবোধক বাক্য", "উত্তরবোধক বাক্য লিখুন"),
      field("question", "WH-question", "WH-question লিখুন"),
    ],
  },
  {
    id: "tense",
    label: "Tense",
    fields: [
      field("sentence", "বাক্য", "বাক্য লিখুন"),
      field("tense", "Tense", "যে tense-এ রূপান্তর করতে হবে", "text"),
      field("answer", "উত্তর", "সঠিক বাক্য লিখুন"),
    ],
  },
  {
    id: "parts-of-speech",
    label: "Parts of Speech",
    fields: [
      field("sentence", "বাক্য", "বাক্য লিখুন"),
      field("word", "চিহ্নিত শব্দ", "শব্দটি লিখুন", "text"),
      field("answer", "Part of Speech", "উত্তর লিখুন", "text"),
    ],
  },
  {
    id: "letter",
    label: "Letter",
    fields: [
      field("recipient", "Recipient / Topic", "প্রাপক বা বিষয় লিখুন", "text"),
      field("body", "Letter", "সম্পূর্ণ letter লিখুন"),
    ],
  },
  {
    id: "email-composition",
    label: "Email and Composition",
    fields: [
      field("topic", "Topic", "বিষয় লিখুন", "text"),
      field("content", "Email / Composition", "সম্পূর্ণ লেখা লিখুন"),
    ],
  },
];

const scholarshipSubsections: StudySubsectionDefinition[] = [
  {
    id: "primary-scholarship",
    label: "প্রাথমিক বৃত্তি",
    fields: [
      field("content", "বৃত্তি প্রস্তুতির বিষয়বস্তু", "প্রাথমিক বৃত্তির বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "junior-scholarship",
    label: "জুনিয়ন বৃত্তি",
    fields: [
      field("content", "বৃত্তি প্রস্তুতির বিষয়বস্তু", "জুনিয়ন বৃত্তির বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "primary-bangla",
    label: "প্রাথমিক বৃত্তি - বাংলা",
    fields: [
      field("content", "বাংলা পাঠের বিষয়বস্তু", "প্রাথমিক বৃত্তির বাংলা বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "primary-english",
    label: "প্রাথমিক বৃত্তি - ইংরেজি",
    fields: [
      field("content", "ইংরেজি পাঠের বিষয়বস্তু", "প্রাথমিক বৃত্তির ইংরেজি বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "primary-mathematics",
    label: "প্রাথমিক বৃত্তি - গণিত",
    fields: [
      field("content", "গণিত পাঠের বিষয়বস্তু", "প্রাথমিক বৃত্তির গণিত বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "primary-bgs",
    label: "প্রাথমিক বৃত্তি - বাওবি",
    fields: [
      field("content", "বাওবি পাঠের বিষয়বস্তু", "প্রাথমিক বৃত্তির বাওবি বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "primary-science",
    label: "প্রাথমিক বৃত্তি - বিজ্ঞান",
    fields: [
      field("content", "বিজ্ঞান পাঠের বিষয়বস্তু", "প্রাথমিক বৃত্তির বিজ্ঞান বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "junior-bangla",
    label: "জুনিয়ন বৃত্তি - বাংলা",
    fields: [
      field("content", "বাংলা পাঠের বিষয়বস্তু", "জুনিয়ন বৃত্তির বাংলা বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "junior-english",
    label: "জুনিয়ন বৃত্তি - ইংরেজি",
    fields: [
      field("content", "ইংরেজি পাঠের বিষয়বস্তু", "জুনিয়ন বৃত্তির ইংরেজি বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "junior-mathematics",
    label: "জুনিয়ন বৃত্তি - গণিত",
    fields: [
      field("content", "গণিত পাঠের বিষয়বস্তু", "জুনিয়ন বৃত্তির গণিত বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "junior-bgs",
    label: "জুনিয়ন বৃত্তি - বাওবি",
    fields: [
      field("content", "বাওবি পাঠের বিষয়বস্তু", "জুনিয়ন বৃত্তির বাওবি বিষয়বস্তু লিখুন"),
    ],
  },
  {
    id: "junior-science",
    label: "জুনিয়ন বৃত্তি - বিজ্ঞান",
    fields: [
      field("content", "বিজ্ঞান পাঠের বিষয়বস্তু", "জুনিয়ন বৃত্তির বিজ্ঞান বিষয়বস্তু লিখুন"),
    ],
  },
];

const primaryEducationMedalSubsections: StudySubsectionDefinition[] = [
  {
    id: "bangla",
    label: "বাংলা",
    fields: [field("content", "পাঠের বিষয়বস্তু", "বাংলা বিষয়বস্তু লিখুন")],
  },
  {
    id: "english",
    label: "ইংরেজি",
    fields: [field("content", "পাঠের বিষয়বস্তু", "ইংরেজি বিষয়বস্তু লিখুন")],
  },
  {
    id: "mathematics",
    label: "গণিত",
    fields: [field("content", "পাঠের বিষয়বস্তু", "গণিত বিষয়বস্তু লিখুন")],
  },
  {
    id: "general-knowledge",
    label: "সাধারণ জ্ঞান",
    fields: [field("content", "পাঠের বিষয়বস্তু", "সাধারণ জ্ঞানের বিষয়বস্তু লিখুন")],
  },
  {
    id: "handwriting",
    label: "হাতের লেখা",
    fields: [field("content", "পাঠের বিষয়বস্তু", "হাতের লেখা বিষয়বস্তু লিখুন")],
  },
  {
    id: "sports",
    label: "খেলাধুলা",
    fields: [field("content", "পাঠের বিষয়বস্তু", "খেলাধুলার বিষয়বস্তু লিখুন")],
  },
];

const noticeSubsections: StudySubsectionDefinition[] = [
  {
    id: "primary-notice",
    label: "প্রাইমারি",
    fields: [
      field("content", "নোটিশের বিবরণ", "প্রাইমারি নোটিশের বিবরণ লিখুন"),
    ],
  },
  {
    id: "secondary-notice",
    label: "মাধ্যমিক",
    fields: [
      field("content", "নোটিশের বিবরণ", "মাধ্যমিক নোটিশের বিবরণ লিখুন"),
    ],
  },
  {
    id: "higher-secondary-notice",
    label: "উচ্চ মাধ্যমিক",
    fields: [
      field("content", "নোটিশের বিবরণ", "উচ্চ মাধ্যমিক নোটিশের বিবরণ লিখুন"),
    ],
  },
];

const syllabusSubsections: StudySubsectionDefinition[] = [
  {
    id: "syllabus",
    label: "সিলেবাস",
    fields: [],
  },
  {
    id: "exam-routine",
    label: "পরীক্ষার রুটিন",
    fields: [],
  },
];

function normalizedSubject(subject: string): string {
  return subject.trim().toLowerCase();
}

export function getStudySubsections(
  subject: string,
): StudySubsectionDefinition[] {
  const normalized = normalizedSubject(subject);
  if (normalized === "বৃত্তি") {
    return scholarshipSubsections;
  }
  if (normalized === "প্রাথমিক শিক্ষা পদক") {
    return primaryEducationMedalSubsections;
  }
  if (normalized === "নোটিশ") {
    return noticeSubsections;
  }
  if (isSyllabusSubject(normalized)) {
    return syllabusSubsections;
  }
  if (normalized === "bangla" || normalized === "বাংলা") {
    return banglaSubsections;
  }
  if (normalized === "english" || normalized === "ইংরেজি") {
    return englishSubsections;
  }
  return generalSubsections;
}

export function isStudySubsection(
  subject: string,
  subsectionId: string,
): boolean {
  return getStudySubsections(subject).some(
    (subsection) => subsection.id === subsectionId,
  );
}

export function getStudySubsection(
  subject: string,
  subsectionId: string,
): StudySubsectionDefinition | undefined {
  return getStudySubsections(subject).find(
    (subsection) => subsection.id === subsectionId,
  );
}
