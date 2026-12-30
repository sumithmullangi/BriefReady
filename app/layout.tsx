import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "BriefReady | Project brief review",
  description: "Review a project request before you quote.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
