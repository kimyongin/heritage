import { reservationCleaning } from './cleaning'
import type { Command } from './commands'
import { dayOf } from './dates'
import { bookingTimes } from './linen'
import type { Clock, Day, Moments, Workspace } from './types'

type CompletionCommand = Extract<Command, { type: 'setArrivalGuide' | 'setCheckoutCleaning' | 'setStayCleaningCompleted' }>

interface TimelineEntry {
  id: string
  time?: Clock | null
  title: string
  instructions: string[]
  completion?: string
  action?: { label: string; context?: string; checked: boolean; command: (completed: boolean) => CompletionCommand }
  warning?: { message: string; command: Extract<CompletionCommand, { type: 'setCheckoutCleaning' }> }
}

export function dayTimeline(data: Workspace, day: Day, now: Moments): TimelineEntry[] {
  const { checkouts, warnings, nextArrivals } = reservationCleaning(data, now)
  const roomNames = new Map(data.rooms.map(room => [room.id, room.name]))
  const entries: TimelineEntry[] = []

  for (const reservation of data.reservations) {
    if (reservation.state !== 'booked' || day < reservation.start || day > reservation.end) continue
    const room = roomNames.get(reservation.roomId) ?? '객실'
    const { id, start, end } = reservation
    if (day === start) {
      const guided = data.arrivalGuide?.[id] === start
      const pendingCheckout = warnings.get(id)
      entries.push({
        id: 'arrival-' + id, time: bookingTimes(data, reservation).arrival.slice(11), title: room + ' 입실',
        instructions: guided ? [] : ['입실 전에 체크인 안내를 보내세요.'],
        action: { label: '안내 완료', checked: guided,
          command: completed => ({ type: 'setArrivalGuide', reservationId: id, arrivalDay: day, completed }) },
        warning: pendingCheckout && { message: '입실 전에 직전 퇴실 청소를 완료하세요.',
          command: { type: 'setCheckoutCleaning', reservationId: pendingCheckout.reservationId,
            checkoutDay: dayOf(pendingCheckout.departure), completed: true } },
      })
    }
    if (day === end) {
      const completed = checkouts.get(id) === true
      const checkout = data.checkoutCleaning?.[id]
      const used = checkout?.checkoutDay === day ? checkout.linenUse : undefined
      const nextArrival = nextArrivals.get(id)
      const cleaning = nextArrival && dayOf(nextArrival) === day
        ? '퇴실 후 객실을 청소하고, 다음 입실 ' + nextArrival.slice(11) + ' 전까지 마치세요.'
        : '퇴실 후 객실을 청소하세요.'
      entries.push({
        id: 'departure-' + id, time: bookingTimes(data, reservation).departure.slice(11), title: room + ' 퇴실',
        instructions: completed ? (used ? ['침구 ' + used.quantity + '세트 사용'] : []) : [cleaning],
        action: { label: '청소 완료', checked: completed,
          command: completed => ({ type: 'setCheckoutCleaning', reservationId: id, checkoutDay: day, completed }) },
      })
    }
    if (start < day && day < end) {
      const time = data.stayCleaningTimes?.[id]?.[day]
      if (!time) continue
      const completed = data.stayCleaningCompleted?.[id]?.[day] === true
      const used = data.stayCleaningLinenUse?.[id]?.[day]
      entries.push({ id: 'cleaning-' + id, time, title: room + ' 숙박 중 청소',
        instructions: completed ? (used ? ['침구 ' + used.quantity + '세트 사용'] : []) : ['이 시간에 객실을 청소하세요.'],
        action: { label: '청소 완료', context: room + ' 숙박 중', checked: completed,
          command: completed => ({ type: 'setStayCleaningCompleted', reservationId: id, day, completed }) } })
    }
  }

  for (const task of data.tasks) {
    if (task.date !== day || task.status === 'cancelled') continue
    entries.push({ id: 'task-' + task.id, time: task.start, title: task.title,
      instructions: task.memo ? [task.memo] : [], completion: task.status === 'done' ? '완료' : undefined })
  }
  return entries.sort((a, b) => (a.time ?? '24:00').localeCompare(b.time ?? '24:00') || a.title.localeCompare(b.title, 'ko'))
}
