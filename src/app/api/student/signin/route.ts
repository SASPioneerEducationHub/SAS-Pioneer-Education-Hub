import { NextRequest, NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";


function getDb() {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

    if (projectId && clientEmail && privateKey) {
      initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
      });
    } else {
      initializeApp();
    }
  }
  return getFirestore();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const roll = String(body?.roll ?? "").trim();
    let institutionName = String(body?.institutionName ?? "").trim();
    const studentClass = String(body?.studentClass ?? "Class 5").trim();

    if (!name || !roll) {
      return NextResponse.json(
        { error: "শিক্ষার্থীর নাম এবং রোল নম্বর আবশ্যক।" },
        { status: 400 }
      );
    }

    const db = getDb();
    if (!/^Class (?:[1-9]|1[0-2])$/i.test(studentClass)) {
      return NextResponse.json(
        { error: "প্রথম থেকে দ্বাদশ শ্রেণির মধ্যে একটি শ্রেণি নির্বাচন করুন।" },
        { status: 400 },
      );
    }

    const matchingSnapshot = await db
      .collection("students")
      .where("roll", "==", roll)
      .get();

    const registeredMatches = matchingSnapshot.docs
      .map((doc) => doc.data())
      .filter(
        (data) =>
          typeof data.name === "string" &&
          data.name.trim().toLowerCase() === name.toLowerCase(),
      );

    if (registeredMatches.length > 0) {
      const registered = registeredMatches.find(
        (data) => typeof data.studentClass === "string",
      );
      const registeredClass =
        typeof registered?.studentClass === "string"
          ? registered.studentClass
          : "";

      if (
        registeredClass &&
        registeredClass.trim().toLowerCase() !==
          studentClass.trim().toLowerCase()
      ) {
        return NextResponse.json(
          {
            error: `এই শিক্ষার্থী ${registeredClass} শ্রেণিতে নিবন্ধিত। অন্য শ্রেণিতে প্রবেশ করা যাবে না।`,
          },
          { status: 403 },
        );
      }
    }

    const docId = `${studentClass.toLowerCase().replace(/\s+/g, "_")}_${roll}`;
    const studentRef = db.collection("students").doc(docId);
    const snap = await studentRef.get();

    if (!institutionName && snap.exists) {
      const existingData = snap.data() || {};
      institutionName =
        typeof existingData.institutionName === "string"
          ? existingData.institutionName.trim()
          : "";
    }

    if (!institutionName) {
      return NextResponse.json(
        { error: "প্রতিষ্ঠানের নাম আবশ্যক।" },
        { status: 400 }
      );
    }

    let points = 0;
    let studentName = name;
    let approved = false;
    let role: "free" | "premium" = "free";
    let approvedSubjects: string[] = [];

    if (snap.exists) {
      const existing = snap.data() || {};
      points = typeof existing.points === "number" ? existing.points : 0;
      studentName =
        typeof existing.name === "string" && existing.name.trim()
          ? existing.name
          : name;
      // Preserve an explicit true approval, but default a missing or invalid
      // approved field to false.
      const expiresAt =
        typeof existing.accessExpiresAt === "string"
          ? Date.parse(existing.accessExpiresAt)
          : Number.NaN;
      approved =
        existing.approved === true &&
        (!Number.isFinite(expiresAt) || expiresAt > Date.now());
      role = existing.role === "premium" ? "premium" : "free";
      approvedSubjects = Array.isArray(existing.subjectApprovals)
        ? existing.subjectApprovals.filter(
            (subject: unknown): subject is string => typeof subject === "string",
          )
        : [];
      await studentRef.set(
        {
          name: studentName,
          roll,
          institutionName,
          studentClass,
          approved,
          role,
          lastLoginAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } else {
      await studentRef.set({
        name: studentName,
        roll,
        institutionName,
        studentClass,
        points: 0,
        approved: false,
        role: "free",
        subjectApprovals: [],
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      student: {
        id: docId,
        name: studentName,
        roll,
        institutionName,
        studentClass,
        points,
        approved,
        role,
        approvedSubjects,
      },
    });
  } catch (err) {
    console.error("Student sign-in error:", err);
    return NextResponse.json(
      { error: "সার্ভারে শিক্ষার্থী তথ্য যাচাই করতে সমস্যা হয়েছে।" },
      { status: 500 }
    );
  }
}