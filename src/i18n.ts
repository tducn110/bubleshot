import i18n from "i18next"
import { initReactI18next } from "react-i18next"

const LANGUAGE_STORAGE_KEY = "08-shoot-language"
type SupportedLanguage = "vi" | "en"
const isSupportedLanguage = (
  value: string | null,
): value is SupportedLanguage => value === "vi" || value === "en"
const getInitialLanguage = (): SupportedLanguage => {
  if (typeof window === "undefined") return "en"
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (isSupportedLanguage(value)) return value
  } catch {
    // Storage read failure fallback
  }

  return "en"
}

const persistLanguage = (language: string): void => {
  const normalized = language.split("-")[0]
  if (typeof window === "undefined" || !isSupportedLanguage(normalized)) return
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized)
  } catch {
    /* Optional persistence. */
  }
}

export const formatNumber = (value: number, lang?: string): string => {
  const current = lang || i18n.resolvedLanguage || i18n.language || "en"
  return value.toLocaleString(current.startsWith("vi") ? "vi-VN" : "en-US")
}

const syncDocumentLang = (language: string): void => {
  if (typeof document === "undefined") return
  const normalized = language.split("-")[0]
  document.documentElement.lang = isSupportedLanguage(normalized)
    ? normalized
    : "en"
}

export const applyHostLocale = (value?: string | null): void => {
  const normalized = (value || "").split("-")[0].toLowerCase()
  if (isSupportedLanguage(normalized)) {
    void i18n.changeLanguage(normalized)
    syncDocumentLang(normalized)
  }
}

export const selectLanguage = (locale: SupportedLanguage): void => {
  if (typeof window !== "undefined" && typeof (window as any).Wink?.setLocale === "function") {
    (window as any).Wink.setLocale(locale)
  } else {
    applyHostLocale(locale)
    persistLanguage(locale)
  }
}

const resources = {
  vi: {
    translation: {
      common: {
        play: "Chơi",
        pause: "Tạm dừng",
        resume: "Tiếp tục",
        back: "Quay lại",
        close: "Đóng",
        retry: "Chơi lại",
        score: "Điểm",
        play_again: "Chơi lại",
      },
      game: {
        level_clear: "VƯỢT ẢI!",
        you_lose: "BẠN ĐÃ THUA RỒI",
        retry: "LẠI",
        next: "TIẾP",
        play_again: "CHƠI LẠI",
        revive: "HỒI SINH",
        score: "ĐIỂM",
        rank: "HẠNG",
        stage: "MÀN",
      },
      leaderboard: {
        title: "BẢNG XẾP HẠNG",
        subtitle: "TOP 10 CAO THỦ",
        you: "BẠN",
        rank: "HẠNG",
        anonymous: "ẨN DANH",
      },
      settings: {
        title: "Cài đặt",
        language: "Ngôn ngữ",
        music: "Nhạc nền",
        sfx: "Hiệu ứng âm thanh",
        haptics: "Rung",
        on: "Bật",
        off: "Tắt",
      },
      powerups: {
        title: "KỸ NĂNG BỔ TRỢ",
        rows3_title: "Bắn 3 tia",
        rows3_desc: "Bắn chùm 3 bóng cùng lúc",
        bomb_title: "Bom nổ",
        bomb_desc: "Phá hủy bóng xung quanh",
        rainbow_title: "Cầu vồng",
        rainbow_desc: "Khớp với mọi màu bóng",
        lightning_title: "Tia sét",
        lightning_desc: "Quét sạch cả một hàng bóng",
        deactivated: "Đã hủy bổ trợ",
        used: "Đã hết lượt dùng",
      },
    },
  },
  en: {
    translation: {
      common: {
        play: "Play",
        pause: "Pause",
        resume: "Resume",
        back: "Back",
        close: "Close",
        retry: "Play again",
        score: "Score",
        play_again: "Play again",
      },
      game: {
        level_clear: "LEVEL CLEAR!",
        you_lose: "YOU LOST!",
        retry: "RETRY",
        next: "NEXT",
        play_again: "PLAY AGAIN",
        revive: "REVIVE",
        score: "SCORE",
        rank: "RANK",
        stage: "STAGE",
      },
      leaderboard: {
        title: "LEADERBOARD",
        subtitle: "TOP 10 PLAYERS",
        you: "YOU",
        rank: "RANK",
        anonymous: "ANONYMOUS",
      },
      settings: {
        title: "Settings",
        language: "Language",
        music: "Background music",
        sfx: "Sound effects",
        haptics: "Haptics",
        on: "On",
        off: "Off",
      },
      powerups: {
        title: "POWER-UPS",
        rows3_title: "Triple shot",
        rows3_desc: "Fires 3 bubbles at once",
        bomb_title: "Bomb",
        bomb_desc: "Explodes adjacent bubbles",
        rainbow_title: "Rainbow",
        rainbow_desc: "Matches any bubble color",
        lightning_title: "Lightning",
        lightning_desc: "Clears an entire row of bubbles",
        deactivated: "Deactivated",
        used: "Already used this stage",
      },
    },
  },
} as const

const initialLanguage = getInitialLanguage()
syncDocumentLang(initialLanguage)

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  supportedLngs: ["en", "vi"],
  fallbackLng: "en",
  interpolation: { escapeValue: false },
})
i18n.on("languageChanged", (lang) => {
  persistLanguage(lang)
  syncDocumentLang(lang)
})

export default i18n
