import "server-only";

import { getStorage } from "firebase-admin/storage";
import { getFirebaseAdminApp } from "@/lib/firebase-admin";

export function getFirebaseAdminStorageBucket(): ReturnType<
  ReturnType<typeof getStorage>["bucket"]
> {
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET?.trim();
  if (!bucketName) {
    throw new Error(
      "Missing FIREBASE_STORAGE_BUCKET. Set it to the bucket name from Firebase Storage.",
    );
  }

  return getStorage(getFirebaseAdminApp()).bucket(bucketName);
}
