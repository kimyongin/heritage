import { useState } from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { MapPin } from 'lucide-react'
import { FloorPlanConflict, floorPlanHeight, floorPlanWidth, saveGuestGuide } from '../data/floor-plan'
import { resolveGuideText } from '../domain/guest-guide'
import type { BuiltInGuestGuide, CustomGuestGuide, GuidePoint, GuideText, StoredGuestGuide } from '../domain/guest-guide'
import { appliances } from './appliance-manual-data'
import { BuiltInGuideDialog, builtInGuideTranslations } from './built-in-guide'
import { CustomGuideDialog } from './guest-guide-dialog'
import { guestLanguages } from './guest-manual-languages'
import type { GuestLanguage } from './guest-manual-languages'
import { GuideMap, planPosition, useGuideMap } from './guide-map'
import { Button, Field } from './primitives'

interface DraftText {
  name: string
  instructions: string
  note: string
  faq: GuideText['faq']
}

interface GuideDraft {
  id: string
  kind: StoredGuestGuide['kind']
  point?: GuidePoint
  revision?: string
  photo?: string
  texts: Partial<Record<GuestLanguage, DraftText>>
}

const categories = { appliance: '가전', furniture: '가구', other: '기타' } as const
const emptyText: DraftText = { name: '', instructions: '', note: '', faq: [] }

function toDraft(guide: StoredGuestGuide): GuideDraft {
  const translations = guide.kind === 'built-in' ? builtInGuideTranslations(guide) : guide.translations
  const texts = Object.fromEntries(Object.entries(translations).map(([language, text]) => [language, {
    name: text.name, instructions: text.steps.join('\n'), note: text.note ?? '', faq: text.faq,
  }]))
  return { ...guide, texts }
}

function buildGuide(draft: GuideDraft): StoredGuestGuide {
  if (!draft.point) throw new Error('평면도에서 안내 버튼의 위치를 선택해 주세요.')
  const { id, kind, point, revision } = draft

  const translations: CustomGuestGuide['translations'] = {}
  for (const language of Object.keys(guestLanguages) as GuestLanguage[]) {
    const input = draft.texts[language]
    if (!input) continue
    const name = input.name.trim()
    const note = input.note.trim()
    const steps = input.instructions.split('\n').map(step => step.trim()).filter(Boolean)
    const faq = input.faq.map(({ question, answer }) => ({ question: question.trim(), answer: answer.trim() }))
      .filter(({ question, answer }) => question || answer)
    if (!name && !steps.length && !faq.length && !note) continue
    if (!name || !steps.length) throw new Error(guestLanguages[language] + ' 이름과 사용법을 모두 입력해 주세요.')
    if (faq.some(({ question, answer }) => !question || !answer)) {
      throw new Error(guestLanguages[language] + ' FAQ의 질문과 답변을 모두 입력해 주세요.')
    }
    translations[language] = { name, steps, faq, note: note || undefined }
  }
  if (!Object.keys(translations).length) throw new Error('한 언어 이상에서 이름과 사용법을 입력해 주세요.')
  return { id, kind, point, revision, translations, photo: draft.photo }
}

async function loadPhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type)) {
    throw new Error('JPG, PNG, WebP, GIF 또는 AVIF 사진을 선택해 주세요.')
  }
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
  const image = new Image()
  image.src = url
  await image.decode()
  return url
}

export function GuestGuideSettings() {
  const { guides, image, unavailable } = useGuideMap()
  const [draft, setDraft] = useState<GuideDraft>()
  const [message, setMessage] = useState('')
  const items = [
    ...appliances.map(appliance => {
      const info: BuiltInGuestGuide = guides.find((guide): guide is BuiltInGuestGuide => guide.kind === 'built-in' && guide.id === appliance.id)
        ?? { id: appliance.id, kind: 'built-in' as const, point: appliance.point }
      return { name: info.translations?.ko?.name ?? appliance.name, category: '기본 가전', info }
    }),
    ...guides.flatMap(guide => {
      if (guide.kind === 'built-in') return []
      const content = resolveGuideText(guide, 'ko')
      return content ? [{ name: content.text.name, category: categories[guide.kind], info: guide }] : []
    }),
  ]

  function editGuide(guide: GuideDraft) {
    setMessage('')
    setDraft(guide)
  }

  return <section className="floor-plan-history" aria-labelledby="guest-guide-settings-title">
    <div className="guest-guide-list-heading">
      <h3 id="guest-guide-settings-title">게스트 안내 항목</h3>
      {!draft && <Button size="sm" variant="outline" disabled={unavailable}
        onClick={() => editGuide({ id: crypto.randomUUID(), kind: 'appliance', texts: {} })}>안내 항목 추가</Button>}
    </div>
    {message && <p className="muted" role="status">{message}</p>}
    {unavailable && <p className="inline-info warning" role="alert">브라우저에서 안내 항목을 불러오지 못했습니다.</p>}
    {draft ? <GuideForm key={draft.id} initial={draft} image={image} markers={items.map(item => item.info)}
      name={items.find(item => item.info.id === draft.id)?.name} onCancel={() => setDraft(undefined)}
      onSaved={() => { setMessage('안내 항목을 저장했습니다.'); setDraft(undefined) }}/> : <ul>
      {items.map(({ name, category, info }) => <li key={info.id}>
        <div><strong>{name}</strong><small>{category}</small></div>
        <Button size="sm" variant="outline" disabled={unavailable}
          aria-label={name + ' 안내 수정'} onClick={() => editGuide(toDraft(info))}>안내 수정
        </Button>
      </li>)}
    </ul>}
  </section>
}

const arrowMoves: Record<string, GuidePoint> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

function GuideForm({ initial, image, markers, name, onCancel, onSaved }: {
  initial: GuideDraft; image: string; markers: StoredGuestGuide[]; name?: string; onCancel: () => void; onSaved: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [language, setLanguage] = useState<GuestLanguage>('ko')
  const [preview, setPreview] = useState<StoredGuestGuide>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadingPhoto, setLoadingPhoto] = useState(false)
  const text = draft.texts[language] ?? emptyText
  const builtIn = draft.kind === 'built-in'

  function updateText(value: DraftText) {
    setDraft(current => ({ ...current, texts: { ...current.texts, [language]: value } }))
  }

  function setPoint(x: number, y: number) {
    const point: GuidePoint = [Math.max(0, Math.min(Math.round(x), floorPlanWidth)), Math.max(0, Math.min(Math.round(y), floorPlanHeight))]
    setDraft(current => ({ ...current, point }))
  }

  function moveByKey(event: KeyboardEvent<HTMLButtonElement>) {
    const change = arrowMoves[event.key]
    if (!change) return
    event.preventDefault()
    const [x, y] = draft.point ?? [floorPlanWidth / 2, floorPlanHeight / 2]
    const distance = event.shiftKey ? 24 : 8
    setPoint(x + change[0] * distance, y + change[1] * distance)
  }

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setLoadingPhoto(true)
    setError('')
    try {
      const photo = await loadPhoto(file)
      setDraft(current => ({ ...current, photo }))
    } catch (cause) {
      setError(cause instanceof Error && cause.message.startsWith('JPG') ? cause.message : '사진을 읽을 수 없습니다.')
    } finally {
      setLoadingPhoto(false)
    }
  }

  function openPreview() {
    setError('')
    try {
      setPreview(buildGuide(draft))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '미리보기를 열 수 없습니다.')
    }
  }

  async function save() {
    setError('')
    let guide
    try { guide = buildGuide(draft) }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : '안내 내용을 확인해 주세요.')
      return
    }
    setSaving(true)
    try {
      await saveGuestGuide(guide)
      onSaved()
    } catch (cause) {
      setError(cause instanceof FloorPlanConflict
        ? '다른 탭에서 안내 항목을 수정했습니다. 목록에서 다시 열어 주세요.'
        : '안내 항목을 브라우저에 저장하지 못했습니다.')
    } finally {
      setSaving(false)
    }
  }

  return <form className="guest-guide-form" onSubmit={event => { event.preventDefault(); void save() }}>
    <h4>{name ? name + ' 안내 수정' : '새 안내 항목'}</h4>
    <div className="guide-placement-copy">
      <strong>안내 버튼 위치</strong>
      <p id="guide-position-help" className="muted">평면도를 눌러 위치를 고르세요. 키보드로 조정할 때는 방향키를 사용하세요.</p>
    </div>
    <GuideMap image={image} label="안내 위치를 선택할 평면도">
      {markers.filter(marker => marker.id !== draft.id).map(marker =>
        <span aria-hidden="true" key={marker.id} className="guide-position-dot" style={planPosition(marker.point)}/>)}
      {draft.point && <span aria-hidden="true" className="guide-position-marker" style={planPosition(draft.point)}><MapPin size={24}/></span>}
      <button type="button" className="guide-position-target" aria-label="안내 버튼 위치 선택" aria-describedby="guide-position-help"
        onKeyDown={moveByKey} onClick={event => {
          if (event.detail === 0) {
            if (!draft.point) setPoint(floorPlanWidth / 2, floorPlanHeight / 2)
            return
          }
          const box = event.currentTarget.getBoundingClientRect()
          setPoint((event.clientX - box.left) / box.width * floorPlanWidth, (event.clientY - box.top) / box.height * floorPlanHeight)
        }}/>
    </GuideMap>
    <div className="field-grid">
      {!builtIn && <Field label="항목 종류">
        <select value={draft.kind} onChange={event => setDraft(current => ({ ...current, kind: event.target.value as CustomGuestGuide['kind'] }))}>
          {Object.entries(categories).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
        </select>
      </Field>}
      <Field label="편집 언어">
        <select value={language} onChange={event => setLanguage(event.target.value as GuestLanguage)}>
          {Object.entries(guestLanguages).map(([code, label]) => <option key={code} value={code} lang={code}>{label}</option>)}
        </select>
      </Field>
    </div>
    {!builtIn && <p className="muted">한 언어 이상 작성해 주세요. 번역이 없는 언어에서는 원문을 보여줍니다.</p>}
    <Field label="이름"><input value={text.name} onChange={event => updateText({ ...text, name: event.target.value })}/></Field>
    <Field label="사용법"><textarea rows={3} value={text.instructions} onChange={event => updateText({ ...text, instructions: event.target.value })}
      placeholder="단계를 한 줄씩 입력하세요."/></Field>
    <Field label="주의사항"><textarea rows={2} value={text.note} onChange={event => updateText({ ...text, note: event.target.value })}/></Field>
    <Field label="사진 (모든 언어에 공통)"><input type="file" disabled={loadingPhoto} onChange={event => void selectPhoto(event)}
      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"/></Field>
    {builtIn && !draft.photo && <p className="muted">기본 사진이나 그림이 표시됩니다.</p>}
    {draft.photo && <div className="actions">
      <img className="guest-guide-photo-thumb" src={draft.photo} alt="선택한 안내 사진"/>
      <Button size="sm" variant="ghost" disabled={loadingPhoto} onClick={() => setDraft(current => ({ ...current, photo: undefined }))}>{builtIn ? '기본 이미지로 되돌리기' : '사진 제거'}</Button>
    </div>}
    <fieldset className="guest-guide-faq-fields">
      <legend>FAQ</legend>
      {text.faq.map(({ question, answer }, index) => <div key={index} className="guest-guide-faq-row">
        <Field label={'질문 ' + (index + 1)}><input value={question} onChange={event => updateText({
          ...text, faq: text.faq.map((item, i) => i === index ? { ...item, question: event.target.value } : item),
        })}/></Field>
        <Field label={'답변 ' + (index + 1)}><textarea rows={2} value={answer} onChange={event => updateText({
          ...text, faq: text.faq.map((item, i) => i === index ? { ...item, answer: event.target.value } : item),
        })}/></Field>
        <Button size="sm" variant="ghost" aria-label={'FAQ ' + (index + 1) + ' 삭제'}
          onClick={() => updateText({ ...text, faq: text.faq.filter((_, i) => i !== index) })}>삭제</Button>
      </div>)}
      <Button size="sm" variant="outline" onClick={() => updateText({ ...text, faq: [...text.faq, { question: '', answer: '' }] })}>FAQ 추가</Button>
    </fieldset>
    {error && <p role="alert" className="inline-info warning">{error}</p>}
    <div className="form-actions">
      <Button variant="outline" disabled={saving} onClick={onCancel}>취소</Button>
      <Button variant="outline" disabled={saving || loadingPhoto} onClick={openPreview}>게스트 미리보기</Button>
      <Button type="submit" disabled={saving || loadingPhoto}>{saving ? '저장 중' : '저장'}</Button>
    </div>
    {preview && (preview.kind === 'built-in'
      ? <BuiltInGuideDialog id={preview.id} guide={preview} language={language} onClose={() => setPreview(undefined)}/>
      : <CustomGuideDialog guide={preview} language={language} onClose={() => setPreview(undefined)}/>)}
  </form>
}
