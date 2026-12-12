import { addDays, dayOf, monthOf } from '../domain/dates'
import type { Day, Expense, Workspace } from '../domain/types'

function demoExpenses(today: Day, reservationId: string, roomId?: string): Expense[] {
  const day = (offset: number) => {
    const date = addDays(today, offset)
    return monthOf(date) === monthOf(today) ? date : monthOf(today) + '-01'
  }
  return [
    { id: 'demo-expense-cleaning', description: '외주 객실 청소', amount: 35000, paidOn: day(0), category: 'cleaning', reservationId, sample: true },
    { id: 'demo-expense-supplies', description: '세탁 세제 및 수건', amount: 18000, paidOn: day(-2), category: 'supplies', sample: true },
    { id: 'demo-expense-maintenance', description: '샤워기 헤드 교체', amount: 22000, paidOn: day(-4), category: 'maintenance', roomId, sample: true },
    { id: 'demo-expense-utilities', description: '인터넷 요금', amount: 16000, paidOn: day(-6), category: 'utilities', sample: true },
  ]
}

export function addSampleExpenses(data: Workspace, now: string): Workspace {
  const demoStay = data.reservations.find(row => row.id === 'A-124' && row.origin === 'demo' && row.state === 'booked')
  if (data.expenses.length || !demoStay || data.reservations.some(row => row.origin !== 'demo')) return data
  return { ...data, expenses: demoExpenses(dayOf(now), demoStay.id, data.rooms.find(row => row.id === '2')?.id) }
}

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
    expenses: demoExpenses(today, 'A-124', '2'),
    linenBalances: { [day(-2)]: 10, [day(-1)]: 20 },
    opening: null,
    imports: {},
  }
}

export function emptyWorkspace(now: string): Workspace {
  const { rooms, settings } = demoWorkspace(now)
  return { rooms, settings, reservations: [], settlements: [], tasks: [], expenses: [], opening: null, imports: {} }
}
