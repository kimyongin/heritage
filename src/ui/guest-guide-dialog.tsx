import { BookOpen, CookingPot, Sofa } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CustomGuestGuide, GuideText } from '../domain/guest-guide'
import { resolveGuideText } from '../domain/guest-guide'
import { guestUi } from './guest-manual-languages'
import type { GuestLanguage } from './guest-manual-languages'
import { Dialog } from './primitives'

export const guideIcons = { appliance: CookingPot, furniture: Sofa, other: BookOpen }

export function GuestGuideDialog({ title, description, icon, language, contentLanguage = language, text, photo, note, visual, onClose,
  onCloseAutoFocus }: {
  title: string; description?: string; icon: LucideIcon; language: GuestLanguage; contentLanguage?: GuestLanguage
  text: Pick<GuideText, 'steps' | 'faq'>; photo?: string; note?: string; visual?: ReactNode; onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const ui = guestUi[language]
  return <Dialog title={title} description={description} icon={icon} lang={contentLanguage}
    closeLabel={ui.close} onClose={onClose} onCloseAutoFocus={onCloseAutoFocus}>
    <div className="appliance-manual">
      {contentLanguage !== language && <p className="muted" lang={language}>{ui.originalLanguage(contentLanguage)}</p>}
      {visual}
      {photo && <img className="guest-guide-photo" src={photo} alt={title}/>}
      <section aria-labelledby="manual-basics">
        <h3 id="manual-basics" lang={language}>{ui.basics}</h3>
        <ol className="manual-steps">{text.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
        {note && <p className="manual-note">{note}</p>}
      </section>
      {text.faq.length > 0 && <section aria-labelledby="manual-faq">
        <h3 id="manual-faq" lang={language}>{ui.faq}</h3>
        {text.faq.map(({ question, answer }, index) => <details key={index}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>)}
      </section>}
    </div>
  </Dialog>
}

export function CustomGuideDialog({ guide, language, onClose, onCloseAutoFocus }: {
  guide: CustomGuestGuide; language: GuestLanguage; onClose: () => void; onCloseAutoFocus?: (event: Event) => void
}) {
  const presentation = resolveGuideText(guide, language)
  if (!presentation) return null
  return <GuestGuideDialog title={presentation.text.name} icon={guideIcons[guide.kind]} language={language}
    contentLanguage={presentation.language} text={presentation.text} note={presentation.text.note} photo={guide.photo} onClose={onClose} onCloseAutoFocus={onCloseAutoFocus}/>
}
