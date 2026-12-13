import { useRef, useState } from 'react'
import { resolveGuideText } from '../domain/guest-guide'
import { CustomGuideDialog, guideIcons } from './guest-guide-dialog'
import { BuiltInGuideDialog, localizeAppliance } from './built-in-guide'
import type { BuiltInGuestGuide } from '../domain/guest-guide'
import { GuideMap, planButtonPosition, planPosition, useGuideMap } from './guide-map'
import { useSearchParams } from 'react-router-dom'
import type { ManualRoom } from './appliance-manual-data'
import { guestLanguages, guestUi, translatedRooms } from './guest-manual-languages'
import type { GuestLanguage } from './guest-manual-languages'
import { appliances } from './appliance-manual-data'

const languageStorageKey = 'heritage.guest-language'

function resolveGuestLanguage(value: string | null): GuestLanguage | undefined {
  const primary = value?.toLowerCase().split('-')[0]
  if (primary === 'zh') return 'zh-CN'
  if (primary === 'ko' || primary === 'ja' || primary === 'en') return primary
}

export function PropertyManualPage() {
  const [params, setParams] = useSearchParams()
  const { image, guides } = useGuideMap()
  const [savedLanguage, setSavedLanguage] = useState(() => resolveGuestLanguage(window.localStorage.getItem(languageStorageKey)))
  const [selectedId, setSelectedId] = useState<string>()
  const trigger = useRef<HTMLButtonElement>(null)
  const language = resolveGuestLanguage(params.get('lang')) ?? savedLanguage
    ?? navigator.languages.map(resolveGuestLanguage).find(Boolean) ?? 'ko'
  const ui = guestUi[language]
  const roomName = (name: ManualRoom) => language === 'ko' ? name : translatedRooms[language][name]
  const localizedAppliances = appliances.map(item => {
    const override = guides.find((guide): guide is BuiltInGuestGuide => guide.kind === 'built-in' && guide.id === item.id)
    const moved = override?.point.some((coordinate, index) => coordinate !== item.point[index])
    return { ...localizeAppliance(item, language, override), override, moved }
  })
  const selected = localizedAppliances.find(item => item.id === selectedId)
  const customGuides = guides.flatMap(guide => {
    if (guide.kind === 'built-in') return []
    const presentation = resolveGuideText(guide, language)
    return presentation ? [{ guide, presentation }] : []
  })
  const customSelected = customGuides.find(({ guide }) => guide.id === selectedId)

  function restoreFocus(event: Event) {
    if (trigger.current?.isConnected) {
      event.preventDefault()
      trigger.current.focus({ preventScroll: true })
    }
  }

  function selectLanguage(value: string) {
    const next = resolveGuestLanguage(value)
    if (!next) return

    window.localStorage.setItem(languageStorageKey, next)
    setSavedLanguage(next)
    const nextParams = new URLSearchParams(params)
    nextParams.set('lang', next)
    setParams(nextParams, { replace: true })
  }

  return <section className="property-manual" lang={language} aria-labelledby="floor-plan-title">
    <div className="property-manual-heading">
      <div>
        <h2 id="floor-plan-title">{ui.title}</h2>
        <p className="muted">{ui.intro}</p>
        <p className="floor-plan-hint muted">{ui.scroll}</p>
      </div>
      <label className="guest-language">
        <span>{ui.language}</span>
        <select value={language} onChange={event => selectLanguage(event.target.value)}>
          {Object.entries(guestLanguages).map(([code, label]) => <option key={code} value={code} lang={code}>{label}</option>)}
        </select>
      </label>
    </div>
    <GuideMap image={image} label={ui.floor} roomName={roomName}>
      {localizedAppliances.map(item => <button key={item.id} className="floor-plan-item" type="button"
        style={item.moved && item.override ? planButtonPosition(item.override.point) : planPosition(item.point)}
        aria-label={ui.guideButton(item.name.toLowerCase().includes(item.mapLabel.toLowerCase()) ? item.name : item.mapLabel)}
        aria-haspopup="dialog" onClick={event => {
          trigger.current = event.currentTarget
          setSelectedId(item.id)
        }}>
        <item.icon aria-hidden="true"/><span>{item.mapLabel}</span>
      </button>)}
      {customGuides.map(({ guide, presentation }) => {
        const Icon = guideIcons[guide.kind]
        return <button key={guide.id} type="button" className="floor-plan-item" lang={presentation.language}
          style={planButtonPosition(guide.point)} aria-label={guestUi[presentation.language].guideButton(presentation.text.name)}
          aria-haspopup="dialog" onClick={event => {
            trigger.current = event.currentTarget
            setSelectedId(guide.id)
          }}>
          <Icon aria-hidden="true"/><span>{presentation.text.name}</span>
        </button>
      })}
    </GuideMap>
    {selected && <BuiltInGuideDialog id={selected.id} guide={selected.override} language={language}
      onClose={() => setSelectedId(undefined)} onCloseAutoFocus={restoreFocus}/>}
    {customSelected && <CustomGuideDialog guide={customSelected.guide} language={language}
      onClose={() => setSelectedId(undefined)} onCloseAutoFocus={restoreFocus}/>}
  </section>
}
