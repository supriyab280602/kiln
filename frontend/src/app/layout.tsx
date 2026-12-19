import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "kiln — DevSecOps Console",
  description: "Minimal delivery pipeline and backend health console for kiln",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0b0b0c] text-[#f3f2ef] antialiased">
        {children}
      </body>
    </html>
  );
}
