"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface StudentSession {
	id: string;
	name: string;
	roll: string;
	institutionName: string;
	studentClass: string;
	points: number;
	approved: boolean;
	role: "free" | "premium";
	approvedSubjects?: string[];
}

const SESSION_KEY = "sas_pioneer_active_student";
const StudentContext = createContext<StudentSession | null>(null);

export function useStudent() {
	return useContext(StudentContext);
}

export default function StudentGate({ children }: { children: React.ReactNode }) {
	const [student, setStudent] = useState<StudentSession | null>(null);
	const [checkingSession, setCheckingSession] = useState(true);

	const [name, setName] = useState("");
	const [roll, setRoll] = useState("");
	const [institutionName, setInstitutionName] = useState("");
	const [studentClass, setStudentClass] = useState("Class 1");
	const [submitting, setSubmitting] = useState(false);
	const [errorMsg, setErrorMsg] = useState("");
	const [hasLiveClass, setHasLiveClass] = useState(false);
	const [hasLiveExam, setHasLiveExam] = useState(false);
	const pathname = usePathname();

	useEffect(() => {
		const timer = window.setTimeout(async () => {
			try {
				const raw = localStorage.getItem(SESSION_KEY);
				if (raw) {
					const savedStudent = JSON.parse(raw) as StudentSession;
					setStudent(savedStudent);

					// Refresh approval from Firestore so an admin approval toggle
					// takes effect without clearing the browser session.
					const res = await fetch("/api/student/signin", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							name: savedStudent.name,
							roll: savedStudent.roll,
							institutionName: savedStudent.institutionName || "",
							studentClass: savedStudent.studentClass,
						}),
					});

					if (res.ok) {
						const data = await res.json();
						localStorage.setItem(SESSION_KEY, JSON.stringify(data.student));
						setStudent(data.student);
					} else {
						localStorage.removeItem(SESSION_KEY);
						setStudent(null);
						setHasLiveClass(false);
						setHasLiveExam(false);
					}
				}
			} catch {
				localStorage.removeItem(SESSION_KEY);
			} finally {
				setCheckingSession(false);
			}
		}, 0);

		return () => window.clearTimeout(timer);
	}, []);

	useEffect(() => {
		if (!student) {
			return;
		}

		const controller = new AbortController();
		const params = new URLSearchParams({
			studentId: student.id,
			studentClass: student.studentClass,
		});

		fetch(`/api/live?${params.toString()}`, {
			cache: "no-store",
			signal: controller.signal,
		})
			.then((response) => (response.ok ? response.json() : null))
			.then((data: { hasLiveClass?: boolean } | null) => {
				if (data) setHasLiveClass(data.hasLiveClass === true);
			})
			.catch(() => {
				if (!controller.signal.aborted) setHasLiveClass(false);
			});

		return () => controller.abort();
	}, [student]);

	useEffect(() => {
		if (!student) return;
		const controller = new AbortController();
		const params = new URLSearchParams({
			studentId: student.id,
			studentClass: student.studentClass,
		});
		fetch(`/api/exams?${params.toString()}`, {
			cache: "no-store",
			signal: controller.signal,
		})
			.then((response) => (response.ok ? response.json() : null))
			.then((data: { hasLiveExam?: boolean } | null) => {
				if (data) setHasLiveExam(data.hasLiveExam === true);
			})
			.catch(() => {
				if (!controller.signal.aborted) setHasLiveExam(false);
			});
		return () => controller.abort();
	}, [student]);

	const handleSignIn = async (e: React.FormEvent) => {
		e.preventDefault();
		setErrorMsg("");

		if (!name.trim() || !roll.trim() || !institutionName.trim()) {
			setErrorMsg("অনুগ্রহ করে প্রতিষ্ঠানের নাম, শিক্ষার্থীর নাম এবং রোল নম্বর দিন।");
			return;
		}

		setSubmitting(true);
		try {
			const res = await fetch("/api/student/signin", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					name: name.trim(),
					roll: roll.trim(),
					institutionName: institutionName.trim(),
					studentClass,
				}),
			});

			const data = await res.json();
			if (!res.ok) {
				setErrorMsg(data.error || "সাইন ইন ব্যর্থ হয়েছে।");
				return;
			}

			localStorage.setItem(SESSION_KEY, JSON.stringify(data.student));
			setStudent(data.student);
		} catch {
			setErrorMsg("নেটওয়ার্ক বা সার্ভার সংযোগে সমস্যা হয়েছে।");
		} finally {
			setSubmitting(false);
		}
	};

	const handleSignOut = () => {
		localStorage.removeItem(SESSION_KEY);
		setStudent(null);
		setHasLiveClass(false);
		setHasLiveExam(false);
		setName("");
		setRoll("");
		setInstitutionName("");
	};

	if (checkingSession) {
		return (
			<div className="min-h-screen flex items-center justify-center p-6">
				<p className="text-sm text-gray-600">প্রোফাইল যাচাই করা হচ্ছে...</p>
			</div>
		);
	}

	if (pathname.startsWith("/admin")) {
		return <>{children}</>;
	}

	if (!student) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
				<div className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm space-y-4">
					<div>
						<p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
							SAS Pioneer Education Hub
						</p>
						<h1 className="text-xl font-bold text-slate-900 mt-1">
							শিক্ষার্থী সাইন ইন
						</h1>
						<p className="text-sm text-slate-600 mt-1">
							কোর্স, স্টাডি মডিউল ও অগ্রগতি দেখতে নিজের তথ্য দিয়ে প্রবেশ করুন।
						</p>
					</div>

					<form onSubmit={handleSignIn} className="space-y-3">
						<div>
							<label className="block text-xs font-medium text-slate-700 mb-1">
								প্রতিষ্ঠানের নাম
							</label>
							<input
								type="text"
								value={institutionName}
								onChange={(e) => setInstitutionName(e.target.value)}
								placeholder="যেমন: SAS Pioneer School"
								className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
								required
							/>
						</div>

						<div>
							<label className="block text-xs font-medium text-slate-700 mb-1">
								শিক্ষার্থীর নাম
							</label>
							<input
								type="text"
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="যেমন: তানভীর আহমেদ"
								className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
								required
							/>
						</div>

						<div className="grid grid-cols-2 gap-3">
							<div>
								<label className="block text-xs font-medium text-slate-700 mb-1">
									রোল নম্বর
								</label>
								<input
									type="text"
									value={roll}
									onChange={(e) => setRoll(e.target.value)}
									placeholder="যেমন: 01"
									className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
									required
								/>
							</div>

							<div>
								<label className="block text-xs font-medium text-slate-700 mb-1">
									শ্রেণি
								</label>
								<select
									value={studentClass}
									onChange={(e) => setStudentClass(e.target.value)}
									className="w-full rounded-lg border px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
								>
									<option value="Class 1">প্রথম শ্রেণি</option>
									<option value="Class 2">দ্বিতীয় শ্রেণি</option>
									<option value="Class 3">তৃতীয় শ্রেণি</option>
									<option value="Class 4">চতুর্থ শ্রেণি</option>
									<option value="Class 5">পঞ্চম শ্রেণি</option>
									<option value="Class 6">ষষ্ঠ শ্রেণি</option>
									<option value="Class 7">সপ্তম শ্রেণি</option>
									<option value="Class 8">অষ্টম শ্রেণি</option>
									<option value="Class 9">নবম শ্রেণি</option>
									<option value="Class 10">দশম শ্রেণি</option>
									<option value="Class 11">একাদশ শ্রেণি</option>
									<option value="Class 12">দ্বাদশ শ্রেণি</option>
								</select>
							</div>
						</div>

						{errorMsg && (
							<p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">
								{errorMsg}
							</p>
						)}

						<button
							type="submit"
							disabled={submitting}
							className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
						>
							{submitting ? "প্রবেশ করা হচ্ছে..." : "সাইন ইন করে এগিয়ে যান"}
						</button>
					</form>
				</div>
			</div>
		);
	}

	return (
		<StudentContext.Provider value={student}>
			<div className="min-h-screen">
			<div className="border-b bg-white/90 backdrop-blur px-4 py-2.5 flex items-center justify-between gap-3">
				<div className="text-sm">
					<span className="font-semibold text-slate-900">{student.name}</span>{" "}
					<span className="text-slate-500">
						({student.institutionName || "প্রতিষ্ঠান উল্লেখ নেই"} • {student.studentClass} • রোল: {student.roll} • পয়েন্ট: {student.points})
					</span>
				</div>
				<div className="flex items-center gap-2">
					<Link
						href="/textbooks"
						className="rounded-lg border border-[#eab308]/60 bg-[linear-gradient(135deg,#fff3a6,#eab308)] px-3 py-1.5 text-xs font-bold text-[#5f4305] shadow-sm"
					>
						পাঠ্যবই
					</Link>
					<Link
						href="/study-agent"
						className="rounded-lg border border-[#eab308]/40 bg-white px-3 py-1.5 text-xs font-bold text-[#725009]"
					>
						AI সহকারী
					</Link>
					<Link
						href="/live"
						className="relative rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
					>
						লাইভ
						{hasLiveClass && (
							<span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[8px] font-black text-white">
								LIVE
							</span>
						)}
					</Link>
					<Link
						href="/exams"
						className="relative rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-[#a33d3d]"
					>
						পরীক্ষাসমূহ
						{hasLiveExam && (
							<span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[8px] font-black text-white">
								LIVE
							</span>
						)}
					</Link>
					<button
						onClick={handleSignOut}
						className="rounded-lg border px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
					>
						লগ আউট
					</button>
				</div>
			</div>
			{children}
			</div>
		</StudentContext.Provider>
	);
}
