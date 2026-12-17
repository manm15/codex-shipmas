import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Git Naughty or Nice",
  description: "Santa reads your public GitHub history and checks it twice.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
