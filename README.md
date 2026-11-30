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
   `FIREBASE_PRIVATE_KEY` from the downloaded JSON.
5. Keep the private key and `.env.local` out of Git and browser code.

Server-only Firebase helpers are available in `src/lib/firebase-admin.ts`.
For example:

```ts
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

export async function listLessons() {
  return getFirebaseAdminFirestore().collection("lessons").get();
}
```

## Password-protected Admin setup

1. `.env.local`-এ একটি strong unique password দিয়ে `ADMIN_PASSWORD` সেট করুন।
2. Development server restart করুন।
3. `/admin` পেজ খুলে সেট করা password দিয়ে login করুন।
4. Student row-এর **Approve** বা **Revoke** বাটনে ক্লিক করলে
   Firestore-এর `approved` field সাথে সাথে পরিবর্তন হবে।
5. **Add Lesson** tab থেকে শ্রেণি, বিষয়, মডিউল ও শিরোনাম দিয়ে lesson যোগ করুন।
   বাংলা লেখা, English text এবং মডিউলের প্রশ্নব্যাংক সরাসরি লিখুন অথবা `.txt`/
   `.md` ফাইল আপলোড করুন; প্রতিটি লেখা ১০০ KB-এর মধ্যে হতে হবে। Free/Locked
   access status-সহ সব তথ্য Firestore-এর `lessons` collection-এ সেভ হবে।
6. Home page-এর subject card-এ ক্লিক করলে ঐ subject ও শিক্ষার্থীর শ্রেণির
   Firestore lessons ও প্রশ্নব্যাংক দেখা যাবে; অনুমোদনহীন শিক্ষার্থীদের কাছে
   locked lesson content ও প্রশ্নব্যাংক API থেকে পাঠানো হয় না।

Student records সাইন ইন করলে `students/{class_roll}` ডকুমেন্টে
`approved: false` যোগ হবে। Admin panel থেকে toggle করলে সংশ্লিষ্ট
student-এর `approved` status পরিবর্তন হবে।

## Next milestones

1. Confirm the intended learner age groups and course subjects.
2. Add course detail pages and a real course data source.
3. Design student and educator accounts, then choose an authentication and
   database provider before implementing enrollment and progress tracking.
