import { Manrope } from "next/font/google";

/**
 * Manrope, the source store's UI font. Put `manrope.variable` on <html> or
 * <body>; app/site.css reads it through `--font-manrope`.
 */
export const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-manrope",
});
