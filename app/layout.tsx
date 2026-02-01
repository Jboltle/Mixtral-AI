import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mixtral-AI",
  description: "AI-powered Remixing Tool with MIDI controller support",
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
