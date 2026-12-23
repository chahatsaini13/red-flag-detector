import LiveBackground from "@/components/LiveBackground";
import Warmup from "@/components/Warmup";
import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";

const heading = Fredoka({ variable: "--font-heading", subsets: ["latin"] });
const body = Nunito({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Red Flag Detector",
  description: "Patterns in your chats, backed by exact quotes. Patterns, not verdicts.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Warmup />
        <LiveBackground />
        {children}
      </body>
    </html>
  );
}
