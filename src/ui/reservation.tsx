import { Mail, Sparkles } from 'lucide-react'
import { bookingTimes } from '../domain/linen'
import type { Day, Moments, Reservation, Workspace } from '../domain/types'

export function stayDayLabel(data: Workspace, reservation: Reservation, day: Day) {
  if (reservation.state === 'blocked') return { state: '차단' }
  if (day === reservation.start) {
    const time = bookingTimes(data, reservation).arrival.slice(11)
    return { state: '입실', time, standardTime: data.settings.checkIn }
  }
  if (day === reservation.end) {
    const time = bookingTimes(data, reservation).departure.slice(11)
    return { state: '퇴실', time, standardTime: data.settings.checkOut }
  }
  return {
    state: '숙박',
    time: data.stayCleaningTimes?.[reservation.id]?.[day],
    cleaningCompleted: data.stayCleaningCompleted?.[reservation.id]?.[day] ?? false,
  }
}

export function guideCompleted(data: Workspace, reservation: Reservation) {
  return data.arrivalGuide?.[reservation.id] === reservation.start
}

export function cleaningWarning(departure: Moments, now: Moments) {
  return departure > now ? '이전 예약 퇴실 후 청소가 필요합니다.' : '이전 퇴실 청소가 미완료입니다.'
}

export function ReservationCompletion({ kind, context, checked, note, disabled, onChange }: {
  kind: 'guide' | 'cleaning'; context: string; checked: boolean; note?: string; disabled: boolean
  onChange: (completed: boolean) => void
}) {
  const Icon = kind === 'guide' ? Mail : Sparkles
  const label = kind === 'guide' ? '안내 완료' : '청소 완료'
  return <label className="reservation-check">
    <Icon size={18} aria-hidden="true"/>
    <span className="reservation-check-copy"><strong>{label}</strong>{note && <small>{note}</small>}</span>
    <input type="checkbox" checked={checked} disabled={disabled} aria-label={context + ' ' + label}
      onChange={event => onChange(event.target.checked)}/>
  </label>
}
