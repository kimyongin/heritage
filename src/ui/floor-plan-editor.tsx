import { useEffect, useRef, useState } from 'react'
import { PencilRuler } from 'lucide-react'
import sampleFloorPlan from '../assets/floor-plan/hyeritage.drawio?raw'
import sampleFloorPlanImage from '../assets/floor-plan/hyeritage.svg'
import { FloorPlanConflict, listFloorPlanVersions, readFloorPlan, readFloorPlanVersion, restoreFloorPlan, saveFloorPlan, subscribeToFloorPlan } from '../data/floor-plan'
import type { FloorPlanVersion, SavedFloorPlan } from '../data/floor-plan'
import { Button, Card, Dialog } from './primitives'
import { GuestGuideSettings } from './guest-guide-settings'

const editorOrigin = 'https://embed.diagrams.net'
const editorUrl = editorOrigin + '/?embed=1&proto=json&ui=min&lang=ko&spin=1&saveAndExit=0&noExitBtn=1'

interface ExportRequest {
  action: 'export'
  format: 'svg'
  xml: string
  border: number
  scale: number
  theme: 'light'
  requestId: number
}

const savedDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Seoul' })

function versionTitle(version: FloorPlanVersion) {
  if (version.kind === 'sample') return '기본 예시 도면'
  if (version.kind === 'legacy') return version.id + '번 버전 · 이전에 저장한 도면'
  if (version.kind === 'restore') return version.id + '번 버전 · ' + (version.restoredFrom === 0 ? '기본 예시 도면' : version.restoredFrom + '번 버전') + ' 복원'
  return version.id + '번 버전 저장'
}

export function FloorPlanSettings() {
  const [editor, setEditor] = useState<{ xml: string; versionId: number }>()
  const [versions, setVersions] = useState<FloorPlanVersion[]>([])
  const [preview, setPreview] = useState<{ version: FloorPlanVersion; plan?: SavedFloorPlan; expectedCurrent: number }>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let generation = 0
    function refresh() {
      const request = ++generation
      void listFloorPlanVersions().then(history => {
        if (request === generation) setVersions(history)
      }).catch(() => {
        if (request === generation) setError('브라우저에서 평면도 수정 이력을 불러오지 못했습니다.')
      })
    }

    const unsubscribe = subscribeToFloorPlan(refresh)
    refresh()
    return () => { generation++; unsubscribe() }
  }, [])

  async function openEditor() {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const { version, plan } = await readFloorPlan()
      setEditor({ xml: plan?.xml ?? sampleFloorPlan, versionId: version.id })
    } catch {
      setError('브라우저에서 현재 평면도를 읽을 수 없습니다.')
    } finally {
      setBusy(false)
    }
  }

  async function openVersion(version: FloorPlanVersion) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      setPreview({ version, plan: await readFloorPlanVersion(version.id), expectedCurrent: versions[0].id })
    } catch {
      setError('선택한 버전의 평면도를 불러오지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }

  async function restoreVersion(id: number, expectedCurrent: number) {
    setBusy(true)
    setError('')
    try {
      await restoreFloorPlan(id, expectedCurrent)
      setPreview(undefined)
      setMessage('평면도를 되돌렸습니다. 복원 직전 도면도 이력에 남아 있습니다.')
    } catch (cause) {
      setError(cause instanceof FloorPlanConflict
        ? '다른 탭에서 평면도가 바뀌었습니다. 현재 버전을 확인하고 다시 시도해 주세요.'
        : '평면도를 되돌리지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return <Card className="floor-plan-settings">
    <div className="section-head">
      <div><p className="eyebrow">게스트 매뉴얼</p><h2>숙소 평면도</h2></div>
      <PencilRuler size={20} aria-hidden="true"/>
    </div>
    <p className="muted">draw.io에서 2D 도면을 수정하고 편집기의 저장 버튼을 누르세요. 저장한 도면은 이 브라우저의 게스트 화면에 표시됩니다.</p>
    {!editor && <>
      <div className="actions floor-plan-edit-actions">
        <Button variant="outline" disabled={busy} onClick={() => void openEditor()}>평면도 편집</Button>
        {message && <span className="muted" role="status">{message}</span>}
      </div>
      {error && !preview && <p role="alert" className="inline-info warning">{error}</p>}
      <section className="floor-plan-history" aria-labelledby="floor-plan-history-title">
        <h3 id="floor-plan-history-title">평면도 수정 이력</h3>
        <ul>
          {versions.map((version, index) => <li key={version.id}>
            <div>
              <strong>{versionTitle(version)}</strong>
              {index === 0 && <span className="floor-plan-current">현재 도면</span>}
              {version.savedAt && <time dateTime={version.savedAt}>{savedDate.format(new Date(version.savedAt))}</time>}
              {version.kind === 'legacy' && <small>저장 시각 기록 없음</small>}
            </div>
            <Button variant="outline" size="sm" disabled={busy} aria-label={versionTitle(version) + ' 보기'}
              onClick={() => void openVersion(version)}>버전 보기</Button>
          </li>)}
        </ul>
      </section>
      <GuestGuideSettings/>
    </>}
    {editor && <>
      <p className="muted floor-plan-edit-actions">게스트 안내 버튼 위치는 안내 항목에서 수정할 수 있습니다.</p>
      <FloorPlanEditor initialXml={editor.xml} initialVersion={editor.versionId}
        onClose={didSave => {
          if (didSave) setMessage('평면도를 저장했습니다.')
          setEditor(undefined)
        }}/>
    </>}
    {preview && <Dialog title={versionTitle(preview.version)} onClose={() => { if (!busy) { setPreview(undefined); setError('') } }}>
      <img className="floor-plan-history-preview" src={preview.plan?.image ?? sampleFloorPlanImage} alt="선택한 버전의 숙소 평면도"/>
      {error && <p role="alert" className="inline-info warning">{error}</p>}
      {preview.version.id !== versions[0]?.id && <div className="floor-plan-restore">
        <p className="muted">이 도면이 게스트 화면에 표시됩니다. 복원 직전 도면은 이력에 남습니다.</p>
        <Button disabled={busy} onClick={() => void restoreVersion(preview.version.id, preview.expectedCurrent)}>이 버전으로 되돌리기</Button>
      </div>}
    </Dialog>}
  </Card>
}

function FloorPlanEditor({ initialXml, initialVersion, onClose }: {
  initialXml: string; initialVersion: number; onClose: (didSave: boolean) => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const initial = useRef(initialXml)
  const modified = useRef(false)
  const didSave = useRef(false)
  const currentXml = useRef(initialXml)
  const [phase, setPhase] = useState<'loading' | 'ready' | 'saving' | 'saved'>('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    let initialized = false
    let baseVersion = initialVersion
    let committing = false
    let sequence = 0
    let pending: ExportRequest | undefined
    let exportTimer: number | undefined
    const loadTimer = window.setTimeout(() => setError('편집기를 불러오지 못했습니다. 인터넷 연결을 확인하고 편집기를 다시 열어 주세요.'), 25000)

    async function receive(event: MessageEvent) {
      if (event.origin !== editorOrigin || event.source !== frame.current?.contentWindow || typeof event.data !== 'string') return
      let message
      try { message = JSON.parse(event.data) }
      catch { return }
      if (message?.event === 'init' && !initialized) {
        initialized = true
        frame.current?.contentWindow?.postMessage(JSON.stringify({ action: 'load', xml: initial.current, autosave: 1 }), editorOrigin)
      } else if (message?.event === 'load') {
        window.clearTimeout(loadTimer)
        setError('')
        setPhase('ready')
      } else if (message?.event === 'autosave' && typeof message.xml === 'string') {
        if (currentXml.current !== message.xml) {
          currentXml.current = message.xml
          modified.current = true
          setPhase(current => current === 'saved' ? 'ready' : current)
        }
      } else if (message?.event === 'save' && typeof message.xml === 'string' && !pending) {
        currentXml.current = message.xml
        modified.current = true
        setPhase('saving')
        setError('')
        pending = { action: 'export', format: 'svg', xml: message.xml, scale: 1, border: 0, theme: 'light', requestId: ++sequence }
        frame.current?.contentWindow?.postMessage(JSON.stringify(pending), editorOrigin)
        exportTimer = window.setTimeout(() => {
          pending = undefined
          setPhase('ready')
          setError('도면 내보내기가 지연되고 있습니다. 편집기에서 다시 저장을 눌러 주세요.')
        }, 20000)
      } else if (message?.event === 'export' && pending && !committing && message.message?.requestId === pending.requestId) {
        window.clearTimeout(exportTimer)
        const xml = pending.xml
        committing = true
        try {
          const version = await saveFloorPlan(xml, typeof message.data === 'string' ? message.data : '', message.modelBounds, baseVersion)
          baseVersion = version.id
          didSave.current = true
          modified.current = currentXml.current !== xml
          setPhase('saved')
        } catch (cause) {
          setPhase('ready')
          setError(cause instanceof FloorPlanConflict
            ? '다른 탭에서 평면도가 바뀌었습니다. 최신 도면을 편집하려면 편집기를 다시 열어 주세요.'
            : '평면도를 브라우저에 저장하지 못했습니다. 다시 저장해 주세요.')
        } finally {
          pending = undefined
          committing = false
        }
      }
    }

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      if (!modified.current) return
      event.preventDefault()
      event.returnValue = true
    }

    window.addEventListener('message', receive)
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => {
      window.clearTimeout(loadTimer)
      window.clearTimeout(exportTimer)
      window.removeEventListener('message', receive)
      window.removeEventListener('beforeunload', warnBeforeUnload)
    }
  }, [initialVersion])

  return <div className="floor-plan-editor">
    <div className="floor-plan-editor-bar">
      <p role="status" className="muted">
        {phase === 'loading' && !error && 'draw.io 편집기를 불러오는 중입니다.'}
        {phase === 'saving' && '평면도를 저장하는 중입니다.'}
        {phase === 'saved' && '평면도를 저장했습니다. 게스트 화면에서 확인할 수 있습니다.'}
      </p>
      <Button variant="outline" size="sm" disabled={phase === 'saving'} onClick={() => {
        if (modified.current && !window.confirm('저장하지 않은 변경사항을 버리고 편집기를 닫을까요?')) return
        onClose(didSave.current)
      }}>편집기 닫기</Button>
    </div>
    {error && <p role="alert" className="inline-info warning">{error}</p>}
    <iframe ref={frame} src={editorUrl} title="draw.io 평면도 편집기" referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-same-origin allow-downloads"/>
  </div>
}
