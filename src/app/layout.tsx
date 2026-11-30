import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CuePilot — Competition music, cleared for takeoff", template: "%s · CuePilot" },
  description: "Privacy-first competition music preflight and season readiness for dance studios.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  await connection();

  return <html lang="en"><body>{children}</body></html>;
}
