import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, BookOpen, CalendarDays, Database, ReceiptText, Settings, Sprout } from 'lucide-react'
import { BrowserRepository } from './data/local'
import { demoWorkspace, emptyWorkspace } from './data/demo'
import type { HeritageRepository, Command } from './data/repository'
import type { Workspace } from './domain/types'
import { seoulMoment } from './domain/dates'
import { CalendarPage } from './ui/calendar'
import { EditorDialog } from './ui/editor'
import type { Editor } from './ui/contracts'
import './style.css'

const SettingsPage = lazy(() => import('./ui/settings').then(module => ({ default: module.SettingsPage })))
const MetricsPage = lazy(() => import('./ui/metrics').then(module => ({ default: module.MetricsPage })))
const ExpensesPage = lazy(() => import('./ui/expenses').then(module => ({ default: module.ExpensesPage })))
const HelpPage = lazy(() => import('./ui/help').then(module => ({ default: module.HelpPage })))

const menu = [
  { path: '/', label: '달력', icon: CalendarDays },
  { path: '/expenses', label: '지출', icon: ReceiptText },
  { path: '/metrics', label: '지표', icon: BarChart3 },
  { path: '/settings', label: '설정', icon: Settings },
  { path: '/guide', label: '설명', icon: BookOpen },
]

function App({ repository }: { repository: HeritageRepository }) {
  const [data, setData] = useState<Workspace>()
  const [editor, setEditor] = useState<Editor | null>(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(seoulMoment)
  const location = useLocation()
  const navigate = useNavigate()
  const active = menu.find(item => item.path === location.pathname || item.path === '/guide' && location.pathname.startsWith('/guide/')) ?? menu[0]

  useEffect(() => {
    let mounted = true
    const refresh = () => void repository.read().then(value => {
      if (mounted) setData(value)
    }).catch(error => { if (mounted) setError(error instanceof Error ? error.message : '브라우저 저장소를 열지 못했습니다.') })
    refresh()
    const unsubscribe = repository.subscribe?.(refresh)
    return () => { mounted = false; unsubscribe?.() }
  }, [repository])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(seoulMoment()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  async function run(command: Command) {
    const updated = await repository.execute(command)
    setError('')
    setData(updated)
  }
  const selectDate = (date: string) => {
    if (active.path === '/') navigate('/?date=' + date, { replace: true })
  }

  const isCalendar = active.path === '/'
  const isGuide = active.path === '/guide'
  return <div className={isCalendar ? 'shell shell-calendar' : 'shell'}>
    <aside className="sidebar">
      <NavLink to="/" className="brand"><span className="brand-icon"><Sprout size={23}/></span>
        <span><strong>Hyeritage</strong><small>혜리티지 운영 관리</small></span></NavLink>
      <nav aria-label="주 메뉴">
        {menu.map(({ path, label, icon: Icon }) => <NavLink to={path} end={path !== '/guide'} key={path}>
          <Icon size={18}/><span>{label}</span></NavLink>)}
      </nav>
      <div className="storage-note"><Database size={16}/><span>이 브라우저에 저장</span></div>
    </aside>
    <main className={isCalendar ? 'main main-calendar' : 'main'}>
      {isCalendar ? <h1 className="sr-only">달력</h1> :
        <header className="top"><div><p className="eyebrow">{data?.settings.propertyName ?? '혜리티지'}</p><h1>{active.label}</h1></div>
          <span className="demo-badge">로컬 데모</span></header>}
      {error && !isGuide && <p role="alert" className="inline-info warning">{error}</p>}
      {!data && !error && !isGuide && <p className="muted" role="status">운영 기록을 불러오는 중입니다.</p>}
      <Suspense fallback={<p className="muted" role="status">화면을 불러오는 중입니다.</p>}>{isGuide ? <HelpPage/> :
        data && (active.path === '/metrics' ? <MetricsPage data={data} now={now} edit={setEditor}/> :
        active.path === '/expenses' ? <ExpensesPage data={data} now={now} edit={setEditor}/> :
        active.path === '/settings' ? <SettingsPage data={data} now={now} run={run}/> :
        <CalendarPage data={data} now={now} edit={setEditor}/>)}</Suspense>
    </main>
    {data && editor && <EditorDialog key={editor.kind} editor={editor} data={data} now={now} run={run}
      selectDate={selectDate} edit={setEditor} onClose={() => setEditor(null)}/>}
  </div>
}

const demo = new URLSearchParams(window.location.search).get('demo') === 'empty'
const repository = new BrowserRepository(window.localStorage, () => (demo ? emptyWorkspace : demoWorkspace)(seoulMoment()),
  seoulMoment, demo ? 'heritage.workspace.empty.v1' : 'heritage.workspace.v1')
createRoot(document.getElementById('root')!).render(<StrictMode><HashRouter><App repository={repository}/></HashRouter></StrictMode>)
