import type { Command } from '../data/repository'
import { bookingTimes } from '../domain/linen'
import type { Day, Moments, Reservation, Workspace } from '../domain/types'

export function stayDayLabel(data: Workspace, reservation: Reservation, day: Day) {
  if (reservation.state === 'blocked') return { state: '차단' }
  if (day === reservation.start) return { state: '입실', time: bookingTimes(data, reservation).arrival.slice(11) }
  if (day === reservation.end) return { state: '퇴실', time: bookingTimes(data, reservation).departure.slice(11) }
  return { state: '숙박', time: data.stayCleaningTimes?.[reservation.id]?.[day] }
}

export function guideCompleted(data: Workspace, reservation: Reservation) {
  return data.arrivalGuide?.[reservation.id] === reservation.start
}

export function cleaningWarning(departure: Moments, now: Moments) {
  return departure > now ? '이전 예약 퇴실 후 청소가 필요합니다.' : '이전 퇴실 청소가 미완료입니다.'
}

export function ReservationCompletion({ stage, roomName, reservation, cleaned, guided, disabled, run }: {
  stage: string; roomName: string; reservation: Reservation; cleaned: boolean; guided: boolean
  disabled?: boolean; run: (command: Command) => void
}) {
  if (stage !== '퇴실' && stage !== '입실') return null
  const checkout = stage === '퇴실'
  const label = checkout ? '청소 완료' : '안내 완료'
  return <label className="reservation-check">
    <input type="checkbox" checked={checkout ? cleaned : guided} disabled={disabled}
      aria-label={roomName + ' ' + stage + ' ' + label} onChange={event => {
        const completed = event.target.checked
        run(checkout
          ? { type: 'setCheckoutCleaning', reservationId: reservation.id, checkoutDay: reservation.end, completed }
          : { type: 'setArrivalGuide', reservationId: reservation.id, arrivalDay: reservation.start, completed })
      }}/>
    {label}
  </label>
}
