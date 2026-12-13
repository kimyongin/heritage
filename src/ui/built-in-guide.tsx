import type { BuiltInGuestGuide } from '../domain/guest-guide'
import { appliances } from './appliance-manual-data'
import { GuestGuideDialog } from './guest-guide-dialog'
import { guestLanguages, guestUi, translatedAppliances, translatedControls, translatedRooms } from './guest-manual-languages'
import type { GuestLanguage, GuestUi } from './guest-manual-languages'

type Appliance = typeof appliances[number]

function defaultAppliance(item: Appliance, language: GuestLanguage) {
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

export function localizeAppliance(item: Appliance, language: GuestLanguage, guide?: BuiltInGuestGuide) {
  const original = defaultAppliance(item, language)
  const updated = guide?.translations?.[language]
  return updated ? { ...original, ...updated, note: updated.note, mapLabel: updated.name === original.name ? original.mapLabel : updated.name } : original
}

export function builtInGuideTranslations(guide: BuiltInGuestGuide) {
  const item = appliances.find(appliance => appliance.id === guide.id)
  if (!item) return {}

  return Object.fromEntries((Object.keys(guestLanguages) as GuestLanguage[]).map(language => {
    const { name, steps, faq, note } = localizeAppliance(item, language, guide)
    return [language, { name, steps, faq, note }]
  }))
}

export function BuiltInGuideDialog({ id, guide, language, onClose, onCloseAutoFocus }: {
  id: string; guide?: BuiltInGuestGuide; language: GuestLanguage; onClose: () => void; onCloseAutoFocus?: (event: Event) => void
}) {
  const original = appliances.find(appliance => appliance.id === id)
  if (!original) return null

  const item = localizeAppliance(original, language, guide)
  const inOriginalLocation = !guide || guide.point.every((coordinate, index) => coordinate === original.point[index])
  const room = language === 'ko' ? item.room : translatedRooms[language][item.room]
  return <GuestGuideDialog title={item.name} description={inOriginalLocation ? room + ' · ' + item.location : undefined}
    icon={item.icon} language={language} text={item} note={item.note} photo={guide?.photo}
    visual={guide?.photo ? undefined : <ApplianceVisual visual={item.visual} language={language} ui={guestUi[language]}/>}
    onClose={onClose} onCloseAutoFocus={onCloseAutoFocus}/>
}
