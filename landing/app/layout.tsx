import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/instrument-sans/400.css";
import "@fontsource/instrument-sans/500.css";
import "@fontsource/instrument-sans/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Keepsy: clipboard history for Mac and Windows",
  description:
    "Keepsy keeps everything you copy in a file on your computer. Press one shortcut to search it and copy it again.",
  openGraph: {
    title: "Keepsy",
    description: "Everything you copy, kept. Free for Mac and Windows.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
