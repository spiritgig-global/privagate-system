export type Locale = "en" | "fr" | "ar";

export const directionByLocale: Record<Locale, "ltr" | "rtl"> = {
  en: "ltr",
  fr: "ltr",
  ar: "rtl",
};
