import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./theme.css";
import { AppShell } from "@/components/app-shell";
const inter = Inter({ subsets: ["latin"], display: "swap" });
const display = Space_Grotesk({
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
      <body className={`${inter.className} ${display.variable}`}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
