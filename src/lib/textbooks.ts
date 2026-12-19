export type TextbookChapter = {
  id: string;
  title: string;
  chapterKey: string;
  classLevel: string;
  subject: string;
  version: string;
  remoteUrl?: string;
  fallbackUrl: string;
};

export type TextbookBook = {
  id: string;
  title: string;
  classLevel: string;
  subject: string;
  chapters: TextbookChapter[];
};

const SUBJECTS = [
  { id: "bangla", label: "বাংলা" },
  { id: "english", label: "ইংরেজি" },
  { id: "mathematics", label: "গণিত" },
  { id: "science", label: "বিজ্ঞান" },
  { id: "bgs", label: "বাংলাদেশ ও বিশ্বপরিচয়" },
] as const;

const CHAPTER_COUNT = 17;
const OFFICIAL_TEXTBOOKS_URL = "https://nctb.gov.bd/";

export const TEXTBOOKS: TextbookBook[] = Array.from(
  { length: 12 },
  (_, classIndex) => {
    const classLevel = `Class ${classIndex + 1}`;
    return SUBJECTS.map((subject) => {
      const bookId = `${classLevel.toLowerCase().replace(" ", "-")}-${subject.id}`;
      return {
        id: bookId,
        title: subject.label,
        classLevel,
        subject: subject.label,
        chapters: Array.from({ length: CHAPTER_COUNT }, (_, chapterIndex) => {
          const chapterNumber = chapterIndex + 1;
          const chapterKey = `${bookId}-chapter-${chapterNumber}`;
          return {
            id: chapterKey,
            chapterKey,
            title: `অধ্যায় ${chapterNumber}`,
            classLevel,
            subject: subject.label,
            version: "1",
            fallbackUrl: OFFICIAL_TEXTBOOKS_URL,
          };
        }),
      };
    });
  },
).flat();

export function getTextbookChapter(chapterKey: string): TextbookChapter | null {
  for (const book of TEXTBOOKS) {
    const chapter = book.chapters.find((item) => item.chapterKey === chapterKey);
    if (chapter) return chapter;
  }
  return null;
}
