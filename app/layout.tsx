import "./globals.css";
import "./finishing.css";
import localFont from "next/font/local";
import { standard, actionShade } from "./accent";
import type { CSSProperties, ReactNode } from "react";

const body = localFont({
  src: "./fonts/dm-sans.woff2",
  weight: "100 1000",
  variable: "--font-body",
});
const heading = localFont({
  src: "./fonts/bricolage-grotesque.woff2",
  weight: "200 800",
  variable: "--font-heading",
});
const note = localFont({
  src: "./fonts/caveat.woff2",
  weight: "400 700",
  variable: "--font-note",
  preload: false,
});

export const metadata = {
  referrer: "no-referrer",
  title: "BriefReady | Project brief review",
  description: "Review a project request before you quote.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-accent={standard}
      style={{"--chosen":standard,"--action":actionShade(standard)} as CSSProperties}
      className={`${body.variable} ${heading.variable} ${note.variable}`}>
      <body>{children}</body>
    </html>
  );
}
