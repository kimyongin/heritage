import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import floorPlanImage from '../assets/floor-plan/hyeritage.svg'
import { floorPlanHeight, floorPlanStorageKey, floorPlanWidth, readFloorPlan } from '../data/floor-plan'
import { useSearchParams } from 'react-router-dom'
import type { ManualRoom } from './appliance-manual-data'
import { guestLanguages, guestUi, translatedAppliances, translatedControls, translatedRooms } from './guest-manual-languages'
import type { GuestLanguage, GuestUi } from './guest-manual-languages'
import { appliances } from './appliance-manual-data'
import { Dialog } from './primitives'

const roomLabels = [
  { name: '주방', point: [227, 165] },
  { name: '침실 3', point: [235, 472] },
  { name: '거실', point: [128, 557] },
  { name: '침실 1', point: [898, 258] },
  { name: '화장실 1', point: [858, 369] },
  { name: '화장실 2', point: [857, 529] },
  { name: '침실 2', point: [945, 758] },
  { name: '식사 공간', point: [499, 388] },
  { name: '현관', point: [578, 813] },
] as const

function planPosition([x, y]: readonly [number, number]): CSSProperties {
  return { left: (x / floorPlanWidth * 100) + '%', top: (y / floorPlanHeight * 100) + '%' }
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
  const [floorPlan, setFloorPlan] = useState(readFloorPlan)

  useEffect(() => {
    function refreshFloorPlan(event: StorageEvent) {
      if (event.key === floorPlanStorageKey || event.key === null) setFloorPlan(readFloorPlan())
    }

    window.addEventListener('storage', refreshFloorPlan)
    return () => window.removeEventListener('storage', refreshFloorPlan)
  }, [])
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
        <img className="floor-plan-image" src={floorPlan?.image ?? floorPlanImage} width={floorPlanWidth} height={floorPlanHeight} alt=""/>
        {roomLabels.map(({ name, point }) => <span key={name} className="floor-plan-label" style={planPosition(point)}>
          {roomName(name)}
        </span>)}
        {localizedAppliances.map(item => <button key={item.id} className="floor-plan-item" type="button"
          style={planPosition(item.point)}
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
