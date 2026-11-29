import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import "./theme.css";
import { AppShell } from "@/components/app-shell";
const body = Figtree({ subsets: ["latin"], display: "swap" });
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});
export const metadata: Metadata = {
  title: "AERIS — Urban Air Intelligence",
  description:
    "Location-aware air quality intelligence for families and communities.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('aeris-theme')==='light')document.documentElement.classList.add('light')}catch{}`,
          }}
        />
      </head>
      <body className={`${body.className} ${display.variable}`}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
