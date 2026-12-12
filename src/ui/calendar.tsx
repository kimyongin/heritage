import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Clock3, Layers3, Mail, Plus, Sparkles, TriangleAlert } from 'lucide-react'
import { addDays, dayLabel, dayNumber, dayOf, daysBetween, fullDayLabel, money, monthLabel, monthOf, moveMonth,
  startOfWeek, validDay, weekdays, weeksInMonth } from '../domain/dates'
import { activeExpenses, sumExpenses } from '../domain/finance'
import { reservationCleaning } from '../domain/cleaning'
import { dayLinen, forecast, requiredSets } from '../domain/linen'
import type { Projection } from '../domain/linen'
import type { Day, Filter, Moments, Reservation, Task, Workspace } from '../domain/types'
import type { Command } from '../data/repository'
import type { Editor } from './contracts'
import { Button, Card, cn } from './primitives'
import { cleaningWarning, guideCompleted, ReservationCompletion, stayDayLabel } from './reservation'

type View = 'month' | 'week' | 'day'
const views: { code: View; label: string }[] = [
  { code: 'month', label: '월간' }, { code: 'week', label: '주간' }, { code: 'day', label: '일간' },
]
const layers: { code: Filter; label: string; icon: typeof CalendarDays }[] = [
  { code: 'reservation', label: '예약', icon: CalendarDays },
  { code: 'task', label: '업무', icon: ClipboardList },
  { code: 'linen', label: '침구', icon: Layers3 },
]
const reservationIconSize = 12

function CleaningIcon() {
  return <Sparkles size={reservationIconSize} className="cleaning-icon reservation-indicator" aria-hidden="true"/>
}

function NextLinenTask({ data, now, onDate }: {
  data: Workspace; now: Moments; onDate: (day: Day) => void
}) {
  const today = dayOf(now)
  const next = data.tasks.filter(t => t.linen && t.status === 'open' && !t.balance && !t.result && t.date && t.date >= today)
    .sort((a, b) => a.date!.localeCompare(b.date!))[0]
  if (!next) return null
  return <section className="next-visit" aria-label="다음 침구 업무">
    <div className="next-main">
      <div className="next-icon"><CalendarDays size={20}/></div>
      <div className="next-copy">
        <p className="eyebrow">다음 침구 업무</p>
        <h2>{dayLabel(next.date!)} · {next.title}</h2>
      </div>
      <Button variant="outline" onClick={() => onDate(next.date!)}>업무 보기 <ArrowRight size={15}/></Button>
    </div>
  </section>
}

function barsForWeek(data: Workspace, start: Day) {
  const end = addDays(start, 6)
  const lanes: number[] = []
  const bars = data.reservations.filter(r => (r.state === 'booked' || r.state === 'blocked') && r.start <= end &&
    (r.state === 'blocked' ? r.end > start : r.end >= start))
    .sort((a, b) => a.start.localeCompare(b.start) || a.roomId.localeCompare(b.roomId))
    .map(r => {
      const lastDay = r.state === 'blocked' ? addDays(r.end, -1) : r.end
      const first = Math.max(0, daysBetween(start, r.start))
      const last = Math.min(6, daysBetween(start, lastDay))
      let lane = lanes.findIndex(value => value < first)
      if (lane < 0) lane = lanes.length
      lanes[lane] = last
      return { r, first, last, lane, lastDay }
    })
  return { bars, lanes: lanes.length }
}

function StayWeek({ data, plan, start, selected, setSelected, now, filters, cleaning, openReservation }: {
  data: Workspace; plan: Projection; start: Day; selected: Day; setSelected: (day: Day) => void; now: Moments; filters: Set<Filter>
  cleaning: ReturnType<typeof reservationCleaning>
  openReservation: (reservationId: string, day: Day) => void
}) {
  const { bars, lanes } = filters.has('reservation') ? barsForWeek(data, start) : { bars: [], lanes: 0 }
  return <div className="week-row" style={{ '--lanes': lanes } as React.CSSProperties}>
    {Array.from({ length: 7 }, (_, i) => {
      const key = addDays(start, i)
      const linen = filters.has('linen') ? dayLinen(data, plan, key, now) : null
      const tasks = filters.has('task') ? data.tasks.filter(t => t.date === key && t.status !== 'cancelled') : []
      const bookingTexts = bars.filter(b => b.first <= i && i <= b.last).map(({ r }) => {
        const { state, time } = stayDayLabel(data, r, key)
        const room = data.rooms.find(room => room.id === r.roomId)
        const departure = state === '입실' ? cleaning.warnings.get(r.id) : undefined
        const status = state === '퇴실' && !cleaning.checkouts.get(r.id) ? '청소 미완료' :
          state === '입실' && !guideCompleted(data, r) ? '안내 미완료' : ''
        return [room?.name, r.state === 'blocked' ? '예약 불가' : state, state === '숙박' && time ? '청소 ' + time : time, status,
          departure ? cleaningWarning(departure, now) : ''].filter(Boolean).join(' ')
      })
      const linenLabel = linen && ('여분 침구 ' + linen.clean + '세트' + (linen.tone === 'amber' ? ', 여유 적음' : ''))
      const label = [fullDayLabel(key), linenLabel, ...bookingTexts, ...tasks.map(task => task.title)].filter(Boolean).join(' · ')
      return <button type="button" className={cn('day-cell', monthOf(key) !== monthOf(selected) && 'outside', key === dayOf(now) && 'today')}
        key={key} aria-label={label} aria-pressed={key === selected} data-day={key} onClick={() => setSelected(key)}>
        <span className="day-heading"><strong>{dayNumber(key)}</strong>
          {linen && <span className={'linen-count ' + linen.tone} title={linenLabel || undefined}>
            {linen.clean}
          </span>}
        </span>
        {tasks.map(task => <span key={task.id} className="day-task">{task.title}</span>)}
      </button>
    })}
    {bars.length > 0 && <div className="stay-bars">
      {bars.map(({ r, first, last, lane, lastDay }) => {
        const room = data.rooms.find(room => room.id === r.roomId)
        return <div key={r.id} data-stay={r.id}
          className={cn('stay-bar', r.state === 'blocked' ? 'blocked' : room?.color, r.start >= start && 'start', lastDay <= addDays(start, 6) && 'end')}
          style={{ gridColumn: (first + 1) + '/' + (last + 2), gridRow: lane + 1, '--stay-days': last - first + 1 } as React.CSSProperties}>
          {Array.from({ length: last - first + 1 }, (_, n) => {
            const day = addDays(start, first + n)
            const { state, time } = stayDayLabel(data, r, day)
            const needsCleaning = state === '퇴실' && !cleaning.checkouts.get(r.id)
            const needsGuide = state === '입실' && !guideCompleted(data, r)
            const warnsCleaning = state === '입실' && cleaning.warnings.has(r.id)
            const continuesFromPreviousWeek = n === 0 && day > r.start
            const continuesToNextWeek = n === last - first && day < lastDay
            const Segment = r.state === 'booked' ? 'button' : 'span'
            const action = Segment === 'button' ? {
              type: 'button' as const,
              'aria-haspopup': 'dialog' as const,
              'aria-label': [fullDayLabel(day), room?.name ?? '객실', state, state === '숙박' && time ? '청소 ' + time : time,
                needsCleaning ? '청소 미완료' : '', needsGuide ? '안내 미완료' : '', warnsCleaning ? '이전 퇴실 청소 미완료' : '']
                .filter(Boolean).join(' '),
              onClick: () => openReservation(r.id, day),
            } : { 'aria-hidden': true }
            return <Segment key={day} className="stay-segment reservation-layout" data-stay-day={day} {...action}>
              {warnsCleaning ? <TriangleAlert className="cleaning-warning-icon reservation-warning" size={reservationIconSize} aria-hidden="true"/> :
                continuesFromPreviousWeek && <span className="reservation-warning stay-continuation">‹</span>}
              <span className="reservation-text">
                <span className="stay-stage">
                  <strong className="stay-room">{room?.name.replace(/실$/, '')}</strong>
                  <span>{state}</span>
                </span>
                {time && <time dateTime={time} title={state === '숙박' ? '청소 예정 시각' : undefined}>{time}</time>}
              </span>
              {(needsCleaning || needsGuide || continuesToNextWeek) && <span className="reservation-indicator stay-trailing">
                {needsCleaning && <CleaningIcon/>}
                {needsGuide && <Mail className="arrival-guide-icon" size={reservationIconSize} aria-hidden="true"/>}
                {continuesToNextWeek && <span className="stay-continuation">›</span>}
              </span>}
            </Segment>
          })}
        </div>
      })}
    </div>}
  </div>
}

function TaskDetail({ data, task, edit, run }: {
 data: Workspace; task: Task; edit: (value: Editor) => void; run: (command: Command) => void
}) {
  const expenses = activeExpenses(data, task.id)
  return <article className="detail-row" data-task-id={task.id}>
    <div className="detail-top"><span className="label task">업무</span>{task.linen && <span className="label task">침구</span>}<h3>{task.title}</h3>
      {task.status !== 'open' && <small>{task.status === 'done' ? '완료' : '취소됨'}</small>}</div>
    {task.linen && <p className="muted">{task.balance ? '확인한 여분 ' + task.balance.quantity + '세트' :
      task.result ? '기존 준비 기록 ' + task.result.quantity + '세트 · ' + dayLabel(dayOf(task.result.readyAt)) + ' ' + task.result.readyAt.slice(11) :
      task.plan ? '기존 준비 계획 ' + task.plan.quantity + '세트 · ' + dayLabel(dayOf(task.plan.readyAt)) + ' ' + task.plan.readyAt.slice(11)
        : '확인한 여분 미기록'}</p>}
    {task.memo && <p className="memo">{task.memo}</p>}
    <div className="actions">
      <Button size="sm" variant="outline" onClick={() => edit({ kind: 'task', day: task.date, task })}>업무 수정</Button>
      <Button size="sm" variant="outline" onClick={() => edit({ kind: 'expenses', task })}>{expenses.length ? '지출 ' + expenses.length + '건 · ' + money(sumExpenses(expenses)) : '지출 기록'}</Button>
      {task.status !== 'cancelled' && <Button size="sm" variant="ghost" onClick={() => run({ type: 'saveTask', value: { ...task, status: task.status === 'done' ? 'open' : 'done' } })}>{task.status === 'done' ? '완료 취소' : '완료'}</Button>}
    </div>
  </article>
}

function DayDetails({ data, plan, selected, now, filters, edit, run, cleaning }: {
  data: Workspace; plan: Projection; selected: Day; now: Moments; filters: Set<Filter>
  edit: (value: Editor) => void; run: (command: Command) => void
  cleaning: ReturnType<typeof reservationCleaning>
}) {
  const linen = filters.has('linen') ? dayLinen(data, plan, selected, now) : null
  const bookings = filters.has('reservation') ? data.reservations.filter(r => r.state === 'booked' && r.start <= selected && r.end >= selected) : []
  const tasks = filters.has('task') ? data.tasks.filter(t => t.date === selected ||
    (t.linen && t.status !== 'cancelled' && t.balance && dayOf(t.balance.at) === selected)) : []
  const returns = filters.has('task') ? data.tasks.filter(task => {
    const item = task.result ?? task.plan
    return item?.place === 'home' && dayOf(item.readyAt) === selected && (plan.prepared.get(task.id) ?? 0) > 0
  }) : []
  return <Card className="day-details">
    <div className="section-head"><div><p className="eyebrow">선택한 날짜</p><h2 id="day-details" tabIndex={-1}>{fullDayLabel(selected)}</h2></div>
      <Button onClick={() => edit({ kind: 'task', day: selected })}><Plus size={16}/> 업무 추가</Button></div>
    {linen ? <>
      <dl className="linen-stats">
        <div><dt>세탁 대기</dt><dd>{linen.dirty === null ? '미확인' : linen.dirty + '세트'}</dd></div>
        <div><dt>깨끗한 여분</dt><dd>{linen.clean}세트</dd></div>
        <div><dt>입실 기준 필요</dt><dd>{linen.planned}세트</dd></div>
      </dl>
      <p className="linen-breakdown muted">{linen.confirmed !== undefined
        ? '업무에서 확인한 여분 ' + linen.confirmed + '세트' + (linen.clean !== linen.confirmed ? ' · 마감 여분 ' + linen.clean + '세트' : '')
        : (data.opening && dayOf(data.opening.at) === selected ? '운영 시작 ' : '전날 여분 ') + linen.startingClean +
          (linen.prepared ? ' + 기존 준비 ' + linen.prepared + ' = 마감 여분 ' + linen.clean : '') + '세트'}</p>
    </> : filters.has('linen') && <div className="inline-info">
      <span>{plan.opening ? '첫 침구 수량 확인 이전 날짜입니다.' : '업무에서 깨끗한 여분을 처음 확인하면 계산이 시작됩니다.'}</span>
    </div>}
    {bookings.map(r => {
      const { state: stage, time } = stayDayLabel(data, r, selected)
      const departure = stage === '입실' ? cleaning.warnings.get(r.id) : undefined
      const cleaned = !!cleaning.checkouts.get(r.id)
      const guided = guideCompleted(data, r)
      const room = data.rooms.find(room => room.id === r.roomId)
      const settlement = data.settlements.find(row => row.reservationId === r.id)
      const payment = settlement?.received ?? settlement?.expected
      return <article key={r.id} className="detail-row">
        <div className="reservation-layout booking-heading">
          {departure && <TriangleAlert className="cleaning-warning-icon reservation-warning" size={reservationIconSize} aria-hidden="true"/>}
          <div className="reservation-text">
            <span className={'label ' + room?.color}>{stage}</span><h3>{room?.name} 예약</h3>
            <small>{stage === '숙박' ? dayLabel(r.start) + '–' + dayLabel(r.end) : <time dateTime={time}>{time}</time>}</small>
          </div>
          {stage === '퇴실' && !cleaned && <CleaningIcon/>}
          {stage === '입실' && !guided && <Mail className="arrival-guide-icon reservation-indicator" size={reservationIconSize} aria-hidden="true"/>}
        </div>
        <p className="muted">{stage !== '숙박' && (stage === '입실' ? '필요 침구 ' : '세탁 대기 ') + requiredSets(data, r, now) + '세트 · '}
          {payment ? (settlement?.received ? '입금 확인 ' : '입금 예정 ') + dayLabel(payment.date) + ' ' + money(payment.amount) : '입금 미기록'}</p>
        {stage === '숙박' && time && <p className="muted">청소 예정 <time dateTime={time}>{time}</time></p>}
        {departure && <p className="cleaning-warning">{cleaningWarning(departure, now)}</p>}
        <div className="actions">
          <Button variant="outline" size="sm" aria-haspopup="dialog"
            onClick={() => edit({ kind: 'reservationActions', reservationId: r.id, day: selected })}>예약 업무</Button>
          <Button variant="outline" size="sm" onClick={() => edit({ kind: 'settlement', reservation: r })}>예약 정산</Button>
          <Button variant="ghost" size="sm" onClick={() => edit({ kind: 'bookingTimes', reservation: r })}>시간 수정</Button>
          <ReservationCompletion stage={stage} roomName={room?.name ?? '객실'} reservation={r} cleaned={cleaned} guided={guided} run={run}/>
        </div>
      </article>
    })}
    {(tasks.length > 0 || returns.length > 0) && <section className="day-work" aria-label="업무 목록">
      <h3>업무</h3>
      {returns.map(task => {
        const item = task.result ?? task.plan!
        return <article key={'return-' + task.id} className="detail-row">
          <div className="detail-top"><span className="label task">침구</span><h3>침구 반입 {task.result ? '기록' : '예정'}</h3>
            <small>{item.readyAt.slice(11)} · {plan.prepared.get(task.id)}세트</small></div>
          <Button size="sm" variant="outline" onClick={() => edit({ kind: 'task', day: task.date, task })}>업무 수정</Button>
        </article>
      })}
      {tasks.map(task => <TaskDetail key={task.id} {...{ data, task, edit, run }}/>)}
    </section>}
    {!tasks.length && !bookings.length && !returns.length && <p className="empty">이 날짜에 표시할 예약이나 업무가 없습니다.</p>}
  </Card>
}

export function CalendarPage({ data, now, edit, run }: {
  data: Workspace; now: Moments; edit: (value: Editor) => void; run: (command: Command) => void
}) {
  const today = dayOf(now)
  const [params, setParams] = useSearchParams()
  const day = params.get('date')
  const selected = day && validDay(day) ? day : today
  const setSelected = (key: Day) => setParams({ date: key }, { replace: true })
  function openReservation(reservationId: string, key: Day) {
    setSelected(key)
    edit({ kind: 'reservationActions', reservationId, day: key })
  }
  const [view, setView] = useState<View>('month')
  const [filters, setFilters] = useState(new Set<Filter>(['reservation', 'task', 'linen']))
  const jump = (key: Day) => { setSelected(key); requestAnimationFrame(() => document.getElementById('day-details')?.focus()) }
  const plan = useMemo(() => forecast(data, now), [data, now])
  const cleaning = useMemo(() => reservationCleaning(data, now), [data, now])
  const week = startOfWeek(selected)
  const starts = view === 'month' ? weeksInMonth(selected) : view === 'week' ? [week] : []
  const shift = (direction: number) => setSelected(view === 'month' ? moveMonth(selected, direction) : addDays(selected, direction * (view === 'week' ? 7 : 1)))
  const title = view === 'month' ? monthLabel(monthOf(selected)) : view === 'week' ? dayLabel(week) + ' – ' + dayLabel(addDays(week, 6)) : fullDayLabel(selected)
  const backlog = data.tasks.filter(t => t.date === null && t.status === 'open')
  useEffect(() => {
    if (params.get('focus') === 'detail') document.getElementById('day-details')?.scrollIntoView({ block: 'start' })
  }, [params])
  return <>
    {(filters.has('task') || filters.has('linen')) && <NextLinenTask data={data} now={now} onDate={jump}/>}
    <section className="calendar-tools" aria-label="달력 보기 설정">
      <div className="tool-line">
        <div className="actions period-control"><Button variant="outline" size="icon" aria-label="이전 기간" onClick={() => shift(-1)}><ChevronLeft size={17}/></Button>
          <h2>{title}</h2><Button variant="outline" size="icon" aria-label="다음 기간" onClick={() => shift(1)}><ChevronRight size={17}/></Button>
          <Button variant="ghost" size="sm" onClick={() => setSelected(today)}>오늘</Button></div>
        <div className="segmented">{views.map(viewOption => <button type="button" key={viewOption.code} aria-pressed={viewOption.code === view}
          onClick={() => setView(viewOption.code)}>{viewOption.label}</button>)}</div>
      </div>
      <div className="tool-line"><div className="actions">
        {layers.map(({ code, label, icon: Icon }) => <button type="button" className="filter-button" key={code} aria-pressed={filters.has(code)} onClick={() => {
          setFilters(current => {
            const next = new Set(current)
            if (next.has(code)) next.delete(code)
            else next.add(code)
            return next
          })
        }}><Icon size={15}/>{label}</button>)}
      </div>{filters.has('linen') && <small className="muted">날짜 옆 숫자 · 깨끗한 여분(세트)</small>}</div>
    </section>
    {view !== 'day' && <section className="calendar" aria-label={title + ' 운영 달력'}>
      <div className="weekdays">{weekdays.map(name => <span key={name}>{name}</span>)}</div>
      {starts.map(start => <StayWeek key={start} {...{ data, plan, start, selected, setSelected, now, filters, cleaning, openReservation }}/>)}
    </section>}
    <div className="detail-grid">
      <DayDetails {...{ data, plan, selected, now, filters, edit, run, cleaning }}/>
      {filters.has('task') && <Card className="backlog"><div className="section-head"><h2>미배정 업무</h2>
        <Button variant="outline" size="sm" onClick={() => edit({ kind: 'task', day: null })}><Plus size={14}/> 추가</Button></div>
        {backlog.length ? backlog.map(task => <button type="button" className="backlog-line" key={task.id} onClick={() => edit({ kind: 'task', day: null, task })}>
          <Clock3 size={15}/><span>{task.title}</span><ChevronRight size={15}/></button>) : <p className="empty">미배정 업무가 없습니다.</p>}
      </Card>}
    </div>
  </>
}
