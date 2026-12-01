import type { Metadata } from "next";
import "./globals.css";
import StudentGate from "./components/StudentGate";
export const metadata: Metadata = {
  title: "SAS Pioneer Education Hub | কৌতুহল তৈরি করুন। আরও এগিয়ে যান।",
  description:
    "দক্ষতা বাড়াতে এবং আত্মবিশ্বাসের সঙ্গে এগিয়ে যেতে সহায়ক পাঠ ও শেখার পথ দেখুন।",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bn" className="h-full antialiased">
      <body className="min-h-full">
  <StudentGate>{children}</StudentGate>
</body>
    </html>
  );
}
