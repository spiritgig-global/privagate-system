import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PRIVAGATE",
  description: "Protect Before You Share.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
