import type { Metadata } from "next";
import "./globals.css";
import StudentGate from "./components/StudentGate";
export const metadata: Metadata = {
  title: "SAS Pioneer Education Hub | Grow curious. Go further.",
  description:
    "Discover clear, encouraging learning paths that help you build skills and move forward with confidence.",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
  <StudentGate>{children}</StudentGate>
</body>
    </html>
  );
}
