import type { Metadata } from "next";
import { Inter, Special_Elite } from "next/font/google";
import { DeskLamp } from "@/components/DeskLamp";
import "./globals.css";

const specialElite = Special_Elite({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-special-elite",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Photo Detective",
  description: "Uncover the fictional backstories hidden inside any photograph.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${specialElite.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="noir-desk-texture relative min-h-full overflow-x-hidden bg-ink font-sans text-paper">
        <DeskLamp />
        <div className="relative z-10 flex min-h-screen flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
