import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BedDouble, ChevronLeft, ChevronRight, Mail, Sparkles, TriangleAlert } from 'lucide-react'
import { addDays, dayLabel, dayNumber, dayOf, daysBetween, fullDayLabel, monthLabel, monthOf, moveMonth,
  startOfWeek, validDay, weekdays, weeksInMonth } from '../domain/dates'
import { reservationCleaning } from '../domain/cleaning'
import { dayLinen, forecast } from '../domain/linen'
import type { Projection } from '../domain/linen'
import type { Day, Moments, Workspace } from '../domain/types'
import type { Editor } from './contracts'
import { Button, cn } from './primitives'
import { cleaningWarning, guideCompleted, stayDayLabel } from './reservation'

type View = 'month' | 'week' | 'day'
const views: { code: View; label: string }[] = [
  { code: 'month', label: '월간' }, { code: 'week', label: '주간' }, { code: 'day', label: '일간' },
]
function CleaningIcon() {
  return <Sparkles size="1em" viewBox="-2 -2 28 28" className="cleaning-icon" aria-hidden="true"/>
}

function barsForRange(data: Workspace, start: Day, dayCount: number) {
  const end = addDays(start, dayCount - 1)
  const lanes: number[] = []
  const bars = data.reservations.filter(r => (r.state === 'booked' || r.state === 'blocked') && r.start <= end &&
    (r.state === 'blocked' ? r.end > start : r.end >= start))
    .sort((a, b) => a.start.localeCompare(b.start) || a.roomId.localeCompare(b.roomId))
    .map(r => {
      const lastDay = r.state === 'blocked' ? addDays(r.end, -1) : r.end
      const first = Math.max(0, daysBetween(start, r.start))
      const last = Math.min(dayCount - 1, daysBetween(start, lastDay))
      let lane = lanes.findIndex(value => value < first)
      if (lane < 0) lane = lanes.length
      lanes[lane] = last
      return { r, first, last, lane, lastDay }
    })
  return { bars, lanes: lanes.length }
}

function StayRange({ data, plan, start, dayCount, selected, setSelected, now, range, cleaning, openReservation, edit }: {
  data: Workspace; plan: Projection; start: Day; dayCount: number; selected: Day; setSelected: (day: Day) => void; now: Moments
  range: ReturnType<typeof barsForRange>
  cleaning: ReturnType<typeof reservationCleaning>
  openReservation: (reservationId: string, day: Day) => void
  edit: (value: Editor) => void
}) {
  const { bars, lanes } = range
  return <div className="week-row" style={{ '--lanes': lanes } as React.CSSProperties}>
    {Array.from({ length: dayCount }, (_, i) => {
      const key = addDays(start, i)
      const linen = dayLinen(data, plan, key, now)
      const tasks = data.tasks.filter(t => t.date === key && t.status !== 'cancelled')
      const linenLabel = fullDayLabel(key) + ' 침구 여분 ' + (linen ? linen.clean + '세트' : '미기록')
      return <div className={cn('day-cell', monthOf(key) !== monthOf(selected) && 'outside',
        key === dayOf(now) && 'today')} key={key} data-day={key}>
        <div className="day-heading">
          <button type="button" className="day-number" aria-label={fullDayLabel(key)} aria-current={key === dayOf(now) ? 'date' : undefined}
            aria-haspopup="dialog" title="하루 타임라인 보기" onClick={() => {
              setSelected(key)
              edit({ kind: 'dayTimeline', day: key })
            }}>{dayNumber(key)}</button>
          <button type="button" className={cn('linen-button', linen?.tone)}
            aria-label={linenLabel + ' 수정'} aria-haspopup="dialog" title={linenLabel} onClick={() => {
              setSelected(key)
              edit({ kind: 'linenBalance', day: key })
            }}>
            <BedDouble size="1em" aria-hidden="true"/>
            {linen && <span>{linen.clean}</span>}
          </button>
        </div>
        {tasks.map(task => <button type="button" key={task.id} className="day-task" aria-haspopup="dialog"
          onClick={() => { setSelected(key); edit({ kind: 'task', task }) }}>{task.title}</button>)}
      </div>
    })}
    {bars.length > 0 && <div className="stay-bars">
      {bars.map(({ r, first, last, lane, lastDay }) => {
        const room = data.rooms.find(room => room.id === r.roomId)
        return <div key={r.id} data-stay={r.id}
          className={cn('stay-bar', r.state === 'blocked' ? 'blocked' : room?.color, r.start >= start && 'start', lastDay <= addDays(start, dayCount - 1) && 'end')}
          style={{ gridColumn: (first + 1) + '/' + (last + 2), gridRow: lane + 1, '--stay-days': last - first + 1 } as React.CSSProperties}>
          {Array.from({ length: last - first + 1 }, (_, n) => {
            const day = addDays(start, first + n)
            const { state, time, standardTime, cleaningCompleted } = stayDayLabel(data, r, day)
            const hasStayCleaning = state === '숙박' && !!time
            const differsFromStandard = !!standardTime && time !== standardTime
            const standardNote = differsFromStandard ? '표준 ' + state + ' 시간 ' + standardTime : undefined
            const stageLabel = state === '숙박' ? (hasStayCleaning ? '청소' : null) : state
            const needsCleaning = state === '퇴실' ? !cleaning.checkouts.get(r.id) :
              hasStayCleaning && !cleaningCompleted
            const needsGuide = state === '입실' && !guideCompleted(data, r)
            const warnsCleaning = state === '입실' && cleaning.warnings.has(r.id)
            const Segment = r.state === 'booked' ? 'button' : 'span'
            const action = Segment === 'button' ? {
              type: 'button' as const,
              'aria-haspopup': 'dialog' as const,
              'aria-label': [fullDayLabel(day), room?.name ?? '객실', state, hasStayCleaning ? '청소 ' + time : time,
                standardNote, needsCleaning ? '청소 미완료' : '', needsGuide ? '안내 미완료' : '', warnsCleaning ? '이전 퇴실 청소 미완료' : '']
                .filter(Boolean).join(' '),
              onClick: () => openReservation(r.id, day),
            } : { 'aria-hidden': true }
            return <Segment key={day} className="stay-segment" data-stay-day={day} {...action}>
              <span className="reservation-layout">
                <span className="stay-side stay-leading" aria-hidden="true">
                  {warnsCleaning && <TriangleAlert className="cleaning-warning-icon" size="1em"/>}
                </span>
                <span className="reservation-text">
                  <span className="stay-stage">
                    <strong className="stay-room">{room?.name.replace(/실$/, '')}</strong>
                    {stageLabel && <span>{stageLabel}</span>}
                  </span>
                  {time && <time dateTime={time} className={differsFromStandard ? 'reservation-time-exception' : undefined}
                    title={hasStayCleaning ? '청소 예정 시각' : standardNote}>{time}</time>}
                </span>
                <span className="stay-side stay-trailing" aria-hidden="true">
                  {needsCleaning && <CleaningIcon/>}
                  {needsGuide && <Mail className="arrival-guide-icon" size="1em"/>}
                </span>
              </span>
            </Segment>
          })}
        </div>
      })}
    </div>}
  </div>
}

export function CalendarPage({ data, now, edit }: {
  data: Workspace; now: Moments; edit: (value: Editor) => void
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
  const plan = useMemo(() => forecast(data, now), [data, now])
  const cleaning = useMemo(() => reservationCleaning(data, now), [data, now])
  const week = startOfWeek(selected)
  const starts = view === 'month' ? weeksInMonth(selected) : view === 'week' ? [week] : [selected]
  const dayCount = view === 'day' ? 1 : 7
  const ranges = starts.map(start => ({ start, range: barsForRange(data, start, dayCount) }))
  const totalLanes = ranges.reduce((sum, { range }) => sum + range.lanes, 0)
  const shift = (direction: number) => setSelected(view === 'month' ? moveMonth(selected, direction) : addDays(selected, direction * (view === 'week' ? 7 : 1)))
  const title = view === 'month' ? monthLabel(monthOf(selected)) : view === 'week' ? dayLabel(week) + ' – ' + dayLabel(addDays(week, 6)) : fullDayLabel(selected)
  return <>
    <section className="calendar-tools" aria-label="달력 보기 설정">
      <div className="actions period-control"><Button variant="outline" size="icon" aria-label="이전 기간" onClick={() => shift(-1)}><ChevronLeft size="1em"/></Button>
        <h2>{title}</h2><Button variant="outline" size="icon" aria-label="다음 기간" onClick={() => shift(1)}><ChevronRight size="1em"/></Button>
        <Button variant="ghost" size="sm" onClick={() => setSelected(today)}>오늘</Button></div>
      <div className="segmented">{views.map(viewOption => <button type="button" key={viewOption.code} aria-pressed={viewOption.code === view}
        onClick={() => setView(viewOption.code)}>{viewOption.label}</button>)}</div>
    </section>
    <section className={cn('calendar', view === 'day' && 'single-day')} aria-label={title + ' 운영 달력'}
      style={{ '--week-count': ranges.length, '--total-lanes': Math.max(1, totalLanes) } as React.CSSProperties}>
      {view !== 'day' && <div className="weekdays">{weekdays.map(name => <span key={name}>{name}</span>)}</div>}
      {ranges.map(({ start, range }) => <StayRange key={start}
        {...{ data, plan, start, dayCount, selected, setSelected, now, range, cleaning, openReservation, edit }}/>)}
    </section>
  </>
}
