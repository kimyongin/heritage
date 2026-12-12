import { addDays, dayOf } from '../domain/dates'
import type { Workspace } from '../domain/types'

export function demoWorkspace(now: string): Workspace {
  const today = dayOf(now)
  const day = (offset: number) => addDays(today, offset)
  return {
    settings: { propertyName: '혜리티지', checkIn: '15:00', checkOut: '11:00' },
    rooms: [
      { id: '1', name: '1호실', color: 'green', linen: 5 },
      { id: '2', name: '2호실', color: 'blue', linen: 5 },
      { id: '3', name: '3호실', color: 'purple', linen: 4 },
    ],
    reservations: [
      { id: 'A-124', roomId: '1', start: day(-4), end: day(0), origin: 'demo', state: 'booked', linen: 5 },
      { id: 'A-140', roomId: '3', start: day(-3), end: day(0), origin: 'demo', state: 'booked', linen: 4 },
      { id: 'A-128', roomId: '1', start: day(0), end: day(2), origin: 'demo', state: 'booked', linen: 5 },
      { id: 'A-142', roomId: '2', start: day(0), end: day(5), arrival: '14:00', origin: 'demo', state: 'booked', linen: 5 },
      { id: 'A-141', roomId: '3', start: day(0), end: day(4), arrival: '16:00', origin: 'demo', state: 'booked', linen: 4 },
      { id: 'A-143', roomId: '1', start: day(2), end: day(4), origin: 'demo', state: 'booked', linen: 5 },
      { id: 'A-144', roomId: '2', start: day(6), end: day(7), origin: 'demo', state: 'booked', linen: 5 },
      { id: 'A-132', roomId: '1', start: day(8), end: day(11), origin: 'demo', state: 'booked', linen: 5 },
    ],
    settlements: [
      { reservationId: 'A-124', revenue: 320000, fee: 25000, refund: 0, expected: null, received: { date: day(-1), amount: 295000 } },
      { reservationId: 'A-128', revenue: 300000, fee: 40000, refund: 0, expected: { date: day(3), amount: 260000 }, received: null },
    ],
    tasks: [],
    expenses: [],
    linenBalances: { [day(-2)]: 10, [day(-1)]: 20 },
    opening: null,
    imports: {},
  }
}

export function emptyWorkspace(now: string): Workspace {
  const { rooms, settings } = demoWorkspace(now)
  return { rooms, settings, reservations: [], settlements: [], tasks: [], expenses: [], opening: null, imports: {} }
}
