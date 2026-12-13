import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ManualRoom } from './appliance-manual-data'
import { guestLanguages, guestUi, translatedAppliances, translatedControls, translatedRooms } from './guest-manual-languages'
import type { GuestLanguage, GuestUi } from './guest-manual-languages'
import { appliances } from './appliance-manual-data'
import { Dialog } from './primitives'

const spaces = [
  { name: '주방', kind: 'kitchen', area: [0, 0, 28, 30] },
  { name: '침실 3', kind: 'bedroom', area: [0, 30, 28, 20] },
  { name: '거실', kind: 'living', area: [0, 50, 72, 50] },
  { name: '침실 1', kind: 'bedroom', area: [72, 0, 28, 32] },
  { name: '화장실 1', kind: 'bathroom', area: [82, 32, 18, 17] },
  { name: '화장실 2', kind: 'bathroom', area: [82, 49, 18, 17] },
  { name: '침실 2', kind: 'bedroom', area: [72, 66, 28, 34] },
] as const

const furnishings = [
  ['counter', 1, 1, 26, 9], ['counter', 1, 10, 7, 15], ['counter', 2, 31, 15, 6],
  ['sink', 8, 2, 11, 5], ['bed', 4, 40, 16, 8], ['table', 42, 12, 18, 12],
  ['rug', 17, 61, 37, 32], ['sofa', 24, 62, 24, 7], ['sofa', 44, 65, 7, 17],
  ['table', 27, 75, 13, 9], ['counter', 3, 65, 5, 18],
  ['bed', 79, 12, 18, 15], ['bed', 79, 77, 18, 15],
  ['shower', 91, 33, 8, 7], ['sink', 83, 45, 7, 3], ['shower', 91, 50, 8, 7], ['sink', 83, 62, 7, 3],
  ['window', 7, 49, 15, 1], ['window', 9, 98, 18, 1], ['window', 81, 98, 14, 1],
] as const

function areaStyle([left, top, width, height]: readonly number[]): CSSProperties {
  return { left: left + '%', top: top + '%', width: width + '%', height: height + '%' }
}

type Appliance = typeof appliances[number]

const languageStorageKey = 'heritage.guest-language'

function resolveGuestLanguage(value: string | null): GuestLanguage | undefined {
  const primary = value?.toLowerCase().split('-')[0]
  if (primary === 'zh') return 'zh-CN'
  if (primary === 'ko' || primary === 'ja' || primary === 'en') return primary
}

function localizeAppliance(item: Appliance, language: GuestLanguage) {
  if (language === 'ko') return { ...item, mapLabel: item.name }

  const translation = translatedAppliances[language][item.id]
  return {
    ...item,
    name: translation.name,
    mapLabel: translation.mapLabel ?? translation.name,
    location: translation.location,
    steps: translation.steps,
    faq: translation.faq.map(([question, answer]) => ({ question, answer })),
    note: translation.note,
    visual: 'photo' in item.visual
      ? { ...item.visual, title: translation.visualTitle, alt: translation.visualDescription }
      : { ...item.visual, title: translation.visualTitle, hint: translation.visualDescription },
  }
}

function ApplianceVisual({ visual, language, ui }: { visual: Appliance['visual']; language: GuestLanguage; ui: GuestUi }) {
  const control = (label: string) => language === 'ko' ? label : translatedControls[language][label] ?? label

  if ('photo' in visual) return <figure className="appliance-visual">
    <figcaption><strong>{visual.title}</strong><span>{ui.lgSample}</span></figcaption>
    {visual.detail ? <div className="appliance-photo-pair">
      <img src={visual.photo} width="1000" height="1000" alt={visual.alt}/>
      <div>
        <img src={visual.detail} width="207" height="120" alt={ui.touchAlt}/>
        <p>{ui.touchCaption}</p>
      </div>
    </div> : <div className="appliance-annotated-photo">
      <img src={visual.photo} width="350" height="350" alt={visual.alt}/>
      {visual.markers?.map(marker => <span key={marker.label} aria-hidden="true"
        style={{ left: marker.x + '%', top: marker.y + '%' }}>{control(marker.label)}</span>)}
    </div>}
    <div className="appliance-sources">
      <a href={visual.product} hrefLang="ko" target="_blank" rel="noreferrer">{ui.lgProduct}</a>
      {visual.manual && <a href={visual.manual} hrefLang="ko" target="_blank" rel="noreferrer">{ui.lgManual}</a>}
    </div>
  </figure>

  return <figure className="appliance-visual">
    <figcaption><strong>{visual.title}</strong><span>{ui.sample}</span></figcaption>
    <div className="appliance-diagram">
      <div className={'appliance-diagram-device appliance-diagram-' + visual.shape}>
        {visual.display && <div className="appliance-diagram-display">{control(visual.display)}</div>}
        <div className="appliance-diagram-keys">
          {visual.keys.map(({ label, marked }) => <span key={label} className={marked ? 'appliance-diagram-highlight' : undefined}>{control(label)}</span>)}
        </div>
      </div>
    </div>
    <p className="appliance-hint">{visual.hint}</p>
  </figure>
}

export function PropertyManualPage() {
  const [params, setParams] = useSearchParams()
  const [savedLanguage, setSavedLanguage] = useState(() => resolveGuestLanguage(window.localStorage.getItem(languageStorageKey)))
  const [selectedId, setSelectedId] = useState<Appliance['id']>()
  const trigger = useRef<HTMLButtonElement>(null)
  const language = resolveGuestLanguage(params.get('lang')) ?? savedLanguage
    ?? navigator.languages.map(resolveGuestLanguage).find(Boolean) ?? 'ko'
  const ui = guestUi[language]
  const roomName = (name: ManualRoom) => language === 'ko' ? name : translatedRooms[language][name]
  const localizedAppliances = appliances.map(item => localizeAppliance(item, language))
  const selected = localizedAppliances.find(item => item.id === selectedId)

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
    <div className="floor-plan-scroll" tabIndex={0} role="region" aria-label={ui.floor}>
      <div className="floor-plan">
        {spaces.map(({ name, kind, area }) => <div key={name} className={'floor-plan-space floor-plan-' + kind} style={areaStyle(area)}>
          <span>{roomName(name)}</span>
        </div>)}
        <div aria-hidden="true">
          {furnishings.map(([kind, ...area]) => <span key={area.join(',')} className={'floor-plan-furniture floor-plan-' + kind} style={areaStyle(area)}/>)}
        </div>
        <span className="floor-plan-dining">{roomName('식사 공간')}</span>
        <span className="floor-plan-entry">{roomName('현관')}</span>
        {localizedAppliances.map(item => <button key={item.id} className="floor-plan-item" type="button"
          style={{ left: item.point[0] + '%', top: item.point[1] + '%' }}
          aria-label={ui.guideButton(item.name.toLowerCase().includes(item.mapLabel.toLowerCase()) ? item.name : item.mapLabel)}
          aria-haspopup="dialog" onClick={event => {
            trigger.current = event.currentTarget
            setSelectedId(item.id)
          }}>
          <item.icon aria-hidden="true"/><span>{item.mapLabel}</span>
        </button>)}
      </div>
    </div>
    {selected && <Dialog title={selected.name} description={roomName(selected.room) + ' · ' + selected.location} icon={selected.icon}
      lang={language} closeLabel={ui.close} onClose={() => setSelectedId(undefined)} onCloseAutoFocus={event => {
        if (trigger.current?.isConnected) {
          event.preventDefault()
          trigger.current.focus({ preventScroll: true })
        }
      }}>
      <div className="appliance-manual">
        <ApplianceVisual visual={selected.visual} language={language} ui={ui}/>
        <section aria-labelledby="manual-basics">
          <h3 id="manual-basics">{ui.basics}</h3>
          <ol className="manual-steps">{selected.steps.map(step => <li key={step}>{step}</li>)}</ol>
          {selected.note && <p className="manual-note">{selected.note}</p>}
        </section>
        <section aria-labelledby="manual-faq">
          <h3 id="manual-faq">{ui.faq}</h3>
          {selected.faq.map(({ question, answer }) => <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>)}
        </section>
      </div>
    </Dialog>}
  </section>
}
