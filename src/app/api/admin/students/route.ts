import { NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin-auth";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";

const PACKAGE_DURATIONS: Record<string, number> = {
  "3-months": 3 * 30 * 24 * 60 * 60 * 1000,
  "6-months": 6 * 30 * 24 * 60 * 60 * 1000,
  "1-year": 365 * 24 * 60 * 60 * 1000,
  "3-years": 3 * 365 * 24 * 60 * 60 * 1000,
  "5-years": 5 * 365 * 24 * 60 * 60 * 1000,
};

export async function GET(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  try {
    const snapshot = await getFirebaseAdminFirestore()
      .collection("students")
      .get();

    const now = Date.now();
    const students = snapshot.docs.map((doc) => {
      const data = doc.data();
      const expiresAt =
        typeof data.accessExpiresAt === "string"
          ? Date.parse(data.accessExpiresAt)
          : Number.NaN;
      const approved =
        data.approved === true &&
        (!Number.isFinite(expiresAt) || expiresAt > now);

      return {
        id: doc.id,
        ...data,
        approved,
        approvedSubjects: Array.isArray(data.subjectApprovals)
          ? data.subjectApprovals.filter(
              (subject: unknown): subject is string =>
                typeof subject === "string",
            )
          : [],
      };
    });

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
    if (body?.role === "free" || body?.role === "premium") {
      if (!id) {
        return NextResponse.json({ error: "Student id is required." }, { status: 400 });
      }
      await getFirebaseAdminFirestore()
        .collection("students")
        .doc(id)
        .set(
          { role: body.role, roleUpdatedAt: new Date().toISOString() },
          { merge: true },
        );
      return NextResponse.json({ id, role: body.role });
    }

    const approved = body?.approved;
    const packageId =
      typeof body?.packageId === "string" ? body.packageId : "";
    const approvedSubjects = Array.isArray(body?.approvedSubjects)
      ? body.approvedSubjects.filter(
          (subject: unknown): subject is string =>
            typeof subject === "string" && subject.trim().length > 0,
        )
      : undefined;

    if (!id || typeof approved !== "boolean") {
      return NextResponse.json({ error: "Student id and approved status are required." }, { status: 400 });
    }

    let accessExpiresAt: string | null = null;
    if (approved && PACKAGE_DURATIONS[packageId]) {
      accessExpiresAt = new Date(
        Date.now() + PACKAGE_DURATIONS[packageId],
      ).toISOString();
    }

    const update: Record<string, unknown> = {
      approved,
      approvedUpdatedAt: new Date().toISOString(),
    };
    if (approved) {
      update.packageId = packageId || null;
      update.accessExpiresAt = accessExpiresAt;
      if (approvedSubjects) {
        update.subjectApprovals = [...new Set(approvedSubjects)];
      }
    } else {
      update.packageId = null;
      update.accessExpiresAt = null;
      update.subjectApprovals = [];
    }

    await getFirebaseAdminFirestore()
      .collection("students")
      .doc(id)
      .set(
        update,
        { merge: true },
      );

    return NextResponse.json({ id, approved, accessExpiresAt });
  } catch (error) {
    console.error("Failed to update student approval:", error);
    return NextResponse.json({ error: "Failed to update student approval." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!hasValidAdminSession(req)) {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 401 },
    );
  }

  try {
    const body = await req.json();
    const id = String(body?.id ?? "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Student id is required." },
        { status: 400 },
      );
    }

    await getFirebaseAdminFirestore()
      .collection("students")
      .doc(id)
      .delete();

    return NextResponse.json({ id, rejected: true });
  } catch (error) {
    console.error("Failed to reject student:", error);
    return NextResponse.json(
      { error: "শিক্ষার্থী রিজেক্ট করা যায়নি।" },
      { status: 500 },
    );
  }
}
