import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AppleStartup - The GLUE for Early-Stage Startups",
  description: "AI-powered operations layer for startup founders. Automate incubator applications, VC outreach, pitch decks, and more.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
