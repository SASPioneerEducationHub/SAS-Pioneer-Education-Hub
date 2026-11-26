import { NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

export async function GET(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  try {
    const snapshot = await getFirebaseAdminFirestore()
      .collection("students")
      .get();

    const students = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      approved: doc.data().approved === true,
    }));

    return NextResponse.json({ students });
  } catch (error) {
    console.error("Failed to load students:", error);
    return NextResponse.json({ error: "Failed to load students." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = String(body?.id ?? "").trim();
    const approved = body?.approved;

    if (!id || typeof approved !== "boolean") {
      return NextResponse.json({ error: "Student id and approved status are required." }, { status: 400 });
    }

    await getFirebaseAdminFirestore()
      .collection("students")
      .doc(id)
      .set(
        { approved, approvedUpdatedAt: new Date().toISOString() },
        { merge: true },
      );

    return NextResponse.json({ id, approved });
  } catch (error) {
    console.error("Failed to update student approval:", error);
    return NextResponse.json({ error: "Failed to update student approval." }, { status: 500 });
  }
}
