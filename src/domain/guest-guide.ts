export type GuidePoint = [number, number]
export type GuideLanguage = 'ko' | 'zh-CN' | 'ja' | 'en'

export interface GuideText {
  name: string
  steps: string[]
  faq: { question: string; answer: string }[]
  note?: string
}

interface GuidePlacement {
  id: string
  point: GuidePoint
  revision?: string
}

export interface CustomGuestGuide extends GuidePlacement {
  kind: 'appliance' | 'furniture' | 'other'
  translations: Partial<Record<GuideLanguage, GuideText>>
  photo?: string
}

export interface BuiltInGuestGuide extends GuidePlacement {
  kind: 'built-in'
  translations?: Partial<Record<GuideLanguage, GuideText>>
  photo?: string
}

export type StoredGuestGuide = CustomGuestGuide | BuiltInGuestGuide

export function resolveGuideText(guide: CustomGuestGuide, language: GuideLanguage) {
  const fallback = guide.translations.ko ? 'ko' : (Object.keys(guide.translations) as GuideLanguage[])[0]
  const available = guide.translations[language] ? language : fallback
  const text = available && guide.translations[available]
  return text ? { language: available, text } : undefined
}
