import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AAKSHA – AI Personal Photography Coach",
  description:
    "Instant, directional photography coaching for composition, lighting, pose, and framing.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0A0A0B] text-[#F4F4F5] font-sans antialiased selection:bg-[#F59E0B]/20 selection:text-[#F59E0B]">
        {children}
      </body>
    </html>
  );
}
