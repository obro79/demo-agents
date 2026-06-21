import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agent Demo UI",
  description: "Hard-coded browser, chat, and voice agent demos for screen recordings.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

