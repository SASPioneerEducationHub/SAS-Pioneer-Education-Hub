"use client";

import { useEffect, useState, type FormEvent } from "react";

type Student = {
  id: string;
  name?: string;
  roll?: string;
  studentClass?: string;
  points?: number;
  approved: boolean;
};

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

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

  const updateApproval = async (student: Student, approved: boolean) => {
    setUpdatingId(student.id);
    setAuthError("");

    try {
      const response = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: student.id, approved }),
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        setAuthError(data.error || "Approved status পরিবর্তন করা যায়নি।");
        return;
      }

      setStudents((current) =>
        current.map((item) =>
          item.id === student.id ? { ...item, approved } : item,
        ),
      );
    } catch {
      setAuthError("Approved status পরিবর্তন করা যায়নি।");
    } finally {
      setUpdatingId("");
    }
  };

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

        {authError && (
          <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {authError}
          </p>
        )}

        <div className="mt-6 overflow-hidden rounded-2xl border bg-white">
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
                    <th className="px-4 py-3">শ্রেণি</th>
                    <th className="px-4 py-3">বর্তমান স্ট্যাটাস</th>
                    <th className="px-4 py-3">পরিবর্তন</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 font-medium">{student.name || "-"}</td>
                      <td className="px-4 py-3">{student.roll || "-"}</td>
                      <td className="px-4 py-3">{student.studentClass || "-"}</td>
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
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateApproval(student, !student.approved)
                          }
                          disabled={updatingId === student.id}
                          className={`rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                            student.approved
                              ? "bg-red-600 hover:bg-red-700"
                              : "bg-green-600 hover:bg-green-700"
                          }`}
                        >
                          {updatingId === student.id
                            ? "হচ্ছে..."
                            : student.approved
                              ? "Revoke"
                              : "Approve"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
