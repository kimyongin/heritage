import { bookingTimes } from './linen'
import { dayOf } from './dates'
import type { Moments, Workspace } from './types'

export function reservationCleaning(data: Workspace, now: Moments) {
  const checkouts = new Map<string, boolean>()
  const warnings = new Map<string, { reservationId: string; departure: Moments }>()
  const nextArrivals = new Map<string, Moments>()
  for (const room of data.rooms) {
    const stays = data.reservations
      .filter(r => r.roomId === room.id && r.state === 'booked')
      .map(r => ({ id: r.id, ...bookingTimes(data, r) }))
      .sort((a, b) => a.departure.localeCompare(b.departure))
    const arrivals = [...stays].sort((a, b) => a.arrival.localeCompare(b.arrival))
    const completed = data.tasks.flatMap(task => {
      const cleaning = task.cleaning
      return task.status !== 'cancelled' && cleaning?.completedAt && cleaning.completedAt <= now &&
        cleaning.roomIds.includes(room.id) ? [dayOf(cleaning.completedAt)] : []
    })

    for (const stay of stays) {
      const checkoutDay = dayOf(stay.departure)
      const recorded = data.checkoutCleaning?.[stay.id]
      const next = arrivals.find(candidate => candidate.id !== stay.id && candidate.arrival >= stay.departure)
      if (next) nextArrivals.set(stay.id, next.arrival)
      const arrivalDay = next ? dayOf(next.arrival) : dayOf(now)
      const isCompleted = recorded?.checkoutDay === checkoutDay ? recorded.completed :
        completed.some(day => day >= checkoutDay && day <= arrivalDay)
      checkouts.set(stay.id, isCompleted)
    }

    for (const stay of arrivals) {
      const previous = stays.findLast(candidate => candidate.id !== stay.id && candidate.departure <= stay.arrival)
      if (previous && !checkouts.get(previous.id)) {
        warnings.set(stay.id, { reservationId: previous.id, departure: previous.departure })
      }
    }
  }
  return { checkouts, warnings, nextArrivals }
}
