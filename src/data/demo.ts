import { addDays, at, dayOf } from '../domain/dates'
import type { Day, Task, Workspace } from '../domain/types'

function sampleLinenHistory(firstDay: Day, legacy = false): Task[] {
  return [firstDay, addDays(firstDay, 1)].map((date, index) => ({
    id: 'sample-linen-prep-' + (index + 1),
    title: legacy ? '침구 세탁' : '침구 여분 확인',
    linen: true,
    date,
    start: '11:00',
    end: '18:00',
    memo: legacy ? '데모 예시 · 세탁을 마친 침구 10세트를 준비했습니다.' : '',
    status: 'done',
    ...(legacy ? { result: { quantity: 10, readyAt: at(date, '18:00'), place: 'onsite' as const } } :
      { balance: { quantity: (index + 1) * 10, at: at(date, '18:00') } }),
  }))
}

export function upgradeDemoLinenHistory(data: Workspace): Workspace {
  const { opening } = data
  const sampleStay = data.reservations.find(r => r.id === 'A-124' && r.origin === 'demo')
  if (!opening || !sampleStay || opening.at !== at(addDays(sampleStay.end, -2), '00:00') ||
    opening.clean !== 20 || opening.dirty !== 5) return data

  const firstDay = dayOf(opening.at)
  const lastDay = addDays(firstDay, 1)
  const existingLinenTask = data.tasks.some(task => task.linen && task.date &&
    firstDay <= task.date && task.date <= lastDay)
  const existingArrival = data.reservations.some(r => r.state === 'booked' && firstDay <= r.start && r.start <= lastDay)
  if (existingLinenTask || existingArrival) return data

  return {
    ...data,
    opening: { ...opening, clean: 0, dirty: 25 },
    tasks: [...sampleLinenHistory(firstDay, true), ...data.tasks],
  }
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
    tasks: [
      ...sampleLinenHistory(day(-2)),
      { id: 'clean', title: '객실 청소', linen: false, date: day(0), start: '12:00', end: null, memo: '퇴실 객실 상태 확인', status: 'done' },
      { id: 'check', title: '비품 점검', linen: false, date: day(-1), start: null, end: null, memo: '', status: 'open' },
      { id: 'visit', title: '침구 준비', linen: true, date: day(5), start: '11:30', end: '16:00', memo: '2호실 입실 침구 준비', status: 'open' },
      { id: 'backlog', title: '겨울 침구 교체 검토', linen: false, date: null, start: null, end: null, memo: '', status: 'open' },
    ],
    expenses: [
      { id: 'e-clean', taskId: 'clean', description: '세탁 세제', amount: 12000, paidOn: day(0) },
      { id: 'e-parking', taskId: 'clean', description: '주차비', amount: 5000, paidOn: day(0) },
    ],
    opening: null,
    imports: {},
  }
}


export function emptyWorkspace(now: string): Workspace {
  const { rooms, settings } = demoWorkspace(now)
  return { rooms, settings, reservations: [], settlements: [], tasks: [], expenses: [], opening: null, imports: {} }
}
