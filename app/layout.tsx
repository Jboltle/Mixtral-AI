import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Visual DJ",
  description: "AI-powered Visual DJ Tool with MIDI controller support",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-black text-white antialiased">{children}</body>
    </html>
  );
}
