import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SAS Pioneer Education Hub | Grow curious. Go further.",
  description:
    "Discover clear, encouraging learning paths that help you build skills and move forward with confidence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
