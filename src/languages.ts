// Listed by English name. Keep the endonyms in sync with the VS Code setting.
export const languageNames = {
  "ar": "العربية",
  "bn": "বাংলা",
  "zh-cn": "简体中文",
  "zh-tw": "繁體中文",
  "cs": "Čeština",
  "nl": "Nederlands",
  "en": "English",
  "fil": "Filipino",
  "fr": "Français",
  "de": "Deutsch",
  "gu": "ગુજરાતી",
  "he": "עברית",
  "hi": "हिन्दी",
  "id": "Bahasa Indonesia",
  "it": "Italiano",
  "ja": "日本語",
  "kn": "ಕನ್ನಡ",
  "ko": "한국어",
  "ms": "Bahasa Melayu",
  "ml": "മലയാളം",
  "mr": "मराठी",
  "fa": "فارسی",
  "pl": "Polski",
  "pt": "Português",
  "pa": "ਪੰਜਾਬੀ",
  "ro": "Română",
  "ru": "Русский",
  "es": "Español",
  "sw": "Kiswahili",
  "ta": "தமிழ்",
  "te": "తెలుగు",
  "th": "ไทย",
  "tr": "Türkçe",
  "uk": "Українська",
  "ur": "اردو",
  "vi": "Tiếng Việt"
} as const;
export type Language = keyof typeof languageNames;

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(languageNames, value);
}

export function resolveLanguage(preference: unknown, editorLocale: string): Language {
  if (preference !== "auto") return isLanguage(preference) ? preference : "en";
  const locale = editorLocale.toLowerCase().replaceAll("_", "-");
  if (isLanguage(locale)) return locale;
  const [base, ...parts] = locale.split("-");
  if (base === "zh") {
    if (parts.includes("hans")) return "zh-cn";
    return parts.some(part => ["hant", "hk", "mo", "tw"].includes(part)) ? "zh-tw" : "zh-cn";
  }
  if (base === "tl") return "fil";
  if (base === "iw") return "he";
  if (base === "in") return "id";
  return isLanguage(base) ? base : "en";
}

export function direction(language: Language) {
  return language === "ar" || language === "fa" || language === "he" || language === "ur" ? "rtl" : "ltr";
}
