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
import { getFirebaseAdminAuth } from "@/lib/firebase-admin";

export async function verifyUserIdToken(idToken: string) {
  return getFirebaseAdminAuth().verifyIdToken(idToken);
}
```

## Next milestones

1. Confirm the intended learner age groups and course subjects.
2. Add course detail pages and a real course data source.
3. Design student and educator accounts, then choose an authentication and
   database provider before implementing enrollment and progress tracking.
