import { Inter, Oswald } from "next/font/google";

/** Brand display face reserved for select brand accents only. */
export const headingFont = Oswald({
  subsets: ["latin", "cyrillic"],
  weight: ["500", "700"],
  variable: "--font-heading",
  display: "swap",
  preload: false,
});

/** Primary interface typeface (Latin + Cyrillic). */
export const bodyFont = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-body",
  display: "swap",
  preload: true,
});
