import { useEffect, useRef, useState } from 'react'
import { PencilRuler } from 'lucide-react'
import sampleFloorPlan from '../assets/floor-plan/hyeritage.drawio?raw'
import { readFloorPlan, saveFloorPlan } from '../data/floor-plan'
import { Button, Card } from './primitives'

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

export function FloorPlanSettings() {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(false)

  return <Card className="floor-plan-settings">
    <div className="section-head">
      <div><p className="eyebrow">게스트 매뉴얼</p><h2>숙소 평면도</h2></div>
      <PencilRuler size={20} aria-hidden="true"/>
    </div>
    <p className="muted">draw.io에서 2D 도면을 수정하고 편집기의 저장 버튼을 누르세요. 저장한 도면은 이 브라우저의 게스트 화면에 표시됩니다.</p>
    {!open && <div className="actions floor-plan-edit-actions">
      <Button variant="outline" onClick={() => { setSaved(false); setOpen(true) }}>평면도 편집</Button>
      {saved && <span className="muted" role="status">평면도를 저장했습니다.</span>}
    </div>}
    {open && <>
      <p className="muted floor-plan-edit-actions">게스트용 방 이름과 가전 버튼은 기존 위치에 표시됩니다.</p>
      <FloorPlanEditor initialXml={readFloorPlan()?.xml ?? sampleFloorPlan}
        onClose={didSave => { setSaved(didSave); setOpen(false) }}/>
    </>}
  </Card>
}

function FloorPlanEditor({ initialXml, onClose }: { initialXml: string; onClose: (didSave: boolean) => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const initial = useRef(initialXml)
  const modified = useRef(false)
  const didSave = useRef(false)
  const currentXml = useRef(initialXml)
  const [phase, setPhase] = useState<'loading' | 'ready' | 'saving' | 'saved'>('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    let initialized = false
    let sequence = 0
    let pending: ExportRequest | undefined
    let exportTimer: number | undefined
    const loadTimer = window.setTimeout(() => setError('편집기를 불러오지 못했습니다. 인터넷 연결을 확인하고 편집기를 다시 열어 주세요.'), 25000)

    function receive(event: MessageEvent) {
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
      } else if (message?.event === 'export' && pending && message.message?.requestId === pending.requestId) {
        window.clearTimeout(exportTimer)
        const xml = pending.xml
        pending = undefined
        try {
          saveFloorPlan(xml, typeof message.data === 'string' ? message.data : '', message.modelBounds)
          didSave.current = true
          modified.current = currentXml.current !== xml
          setPhase('saved')
        } catch (cause) {
          setPhase('ready')
          setError(cause instanceof DOMException && cause.name === 'QuotaExceededError'
            ? '브라우저 저장 공간이 부족합니다. 도면에 추가한 큰 이미지를 줄인 뒤 다시 저장해 주세요.'
            : '평면도를 브라우저에 저장하지 못했습니다. 다시 저장해 주세요.')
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
  }, [])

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
