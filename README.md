# SAS Pioneer Education Hub

A responsive education hub built with Next.js, React, TypeScript, and Tailwind
CSS. The first milestone is a public home page with a course catalog and an
overview of the learning approach.

## Requirements

- Node.js LTS
- npm

## Run locally

In PowerShell, from this folder:

```powershell
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Checks

```powershell
npm.cmd run lint
npm.cmd run build
```

## Project structure

- `src/app/page.tsx` — home page, course catalog, and learning approach
- `src/app/layout.tsx` — shared HTML layout and page metadata
- `src/app/globals.css` — global styles and Tailwind CSS

## Firebase Admin setup

1. Open Firebase Console > Project settings > Service accounts.
2. Select **Generate new private key** and download the JSON file.
3. Copy `.env.example` to `.env.local`.
4. Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and
   `FIREBASE_PRIVATE_KEY` from the downloaded JSON. Firebase Storage and a
   Storage bucket are not required.
5. Keep the private key and `.env.local` out of Git and browser code.

Server-only Firebase helpers are available in `src/lib/firebase-admin.ts`.
For example:

```ts
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

export async function listLessons() {
  return getFirebaseAdminFirestore().collection("lessons").get();
}
```

## Textbooks and study assistant

- `/textbooks` shows only the signed-in student's registered class. Textbook
  metadata is static and small; chapter bodies are fetched only on demand.
  Configure a chapter's optional `remoteUrl` in `src/lib/textbooks.ts` to enable
  in-app reading. Until then, students can follow the official NCTB link.
  Opened chapters are cached in IndexedDB with Cache Storage fallback and
  oldest-first cleanup.
- `/study-agent` sends questions to `/api/study-agent`. Configure the server
  environment variable `GEMINI_API_KEY` (or `AI_API_KEY`) to use Gemini; the
  default model is `gemini-3.5-flash-lite`. `AI_API_URL` is optional for Gemini
  and may be a GenerateContent endpoint or its API base URL. For an
  OpenAI-compatible provider, set `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL`.
  Keep keys server-only; never use `NEXT_PUBLIC_` prefixes.
- The AI route reads `config/aiLimits` in Firestore (`freeDailyLimit` defaults
  to 5 and is clamped to 2–5; `premiumDailyLimit` defaults to 100), tracks daily
  usage in `studentAiUsage` using the `Asia/Dhaka` date, and caches repeated
  answers in `aiAnswerCache`. The `/admin` student table can manually set a
  student's `role` to `free` or `premium`; new students default to `free`.

## Password-protected Admin setup

1. `.env.local`-এ একটি strong unique password দিয়ে `ADMIN_PASSWORD` সেট করুন।
2. Development server restart করুন।
3. `/admin` পেজ খুলে সেট করা password দিয়ে login করুন।
4. Student row-এর **Approve** বা **Revoke** বাটনে ক্লিক করলে
   Firestore-এর `approved` field সাথে সাথে পরিবর্তন হবে।
5. **Add Lesson** tab থেকে শ্রেণি, বিষয়, মডিউল ও শিরোনাম দিয়ে lesson যোগ করুন।
   সেকশন হিসেবে **স্টাডি নোট** অথবা **প্রশ্ন ব্যাংক** বেছে নিন। স্টাডি নোটে
   বিষয়ভিত্তিক সাব-সেকশন এবং প্রতিটির জন্য উপযোগী structured fields রয়েছে;
   প্রতিটি Study সাব-সেকশনে অধ্যায় ১–১৭ নির্বাচন করা যায় এবং পুরোনো কনটেন্ট
   অধ্যায় ১-এ fallback হয়;
   পুরোনো বাংলা/English নোট, HTTPS image URL ও কমপ্রেস করা ছবিও রাখা যাবে।
   Admin থেকে Study কনটেন্ট যোগ, সম্পাদনা ও মুছে ফেলা যায়; প্রশ্ন ব্যাংকের
   form/কনটেন্ট আলাদা ও অপরিবর্তিত। `.txt`/`.md` ফাইল সর্বোচ্চ ৫১২ KB।
   ছবি browser-এ কমপ্রেস হয়ে প্রতিটি সর্বোচ্চ ১২৮ KB এবং সম্মিলিত সর্বোচ্চ
   ৭০০ KB raw bytes হিসেবে Firestore-এ সেভ হয়; লেখা ও ছবির সম্মিলিত content
   budget ৭৮০ KB এবং পুরো document safety limit ৮০০ KB। সর্বোচ্চ ১০টি ছবি/URL যোগ
   করা যাবে; Firebase Storage বা Blaze billing লাগবে না।
6. Home page-এর subject card-এ ক্লিক করে **স্টাডি নোট** ও **প্রশ্ন ব্যাংক**
   ট্যাবের মধ্যে বদলান। Study-তে সাব-সেকশন ও অধ্যায় ১–১৭ নির্বাচন করুন।
   অনুমোদনহীন শিক্ষার্থীদের কাছে locked content বা ছবির
   URL পাঠানো হয় না; English সবসময় Locked / Premium থাকে।

Student records সাইন ইন করলে `students/{class_roll}` ডকুমেন্টে
`approved: false` যোগ হবে। Admin panel থেকে toggle করলে সংশ্লিষ্ট
student-এর `approved` status পরিবর্তন হবে।

## Next milestones

1. Confirm the intended learner age groups and course subjects.
2. Add course detail pages and a real course data source.
3. Design student and educator accounts, then choose an authentication and
   database provider before implementing enrollment and progress tracking.
