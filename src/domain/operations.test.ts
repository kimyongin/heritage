import { describe, expect, it } from 'vitest'
import { demoWorkspace } from '../data/demo'
import { BrowserRepository } from '../data/local'
import { applyCommand } from './commands'
import { reservationCleaning } from './cleaning'
import { parseCalendar } from '../data/ical'
import { activeExpenses, monthlyMetrics, sumExpenses } from './finance'
import { dayLinen, forecast } from './linen'

const now = '2026-12-12T12:00'
const stock = (data: ReturnType<typeof demoWorkspace>, day: string, clock = now) =>
  dayLinen(data, forecast(data, clock), day, clock)

describe('입실 전 청소', () => {
  it('links the checkout checkbox to the next arrival and honors an explicit uncheck', () => {
    const original = demoWorkspace(now)
    const toggle = (data: typeof original, completed: boolean) => applyCommand(data, {
      type: 'setCheckoutCleaning', reservationId: 'A-124', checkoutDay: '2026-12-12', completed,
    }, now)
    expect(reservationCleaning(original, now).checkouts.get('A-124')).toBe(false)
    expect(reservationCleaning(original, now).warnings.has('A-128')).toBe(true)
    const checked = toggle(original, true)
    expect(reservationCleaning(checked, now).checkouts.get('A-124')).toBe(true)
    expect(reservationCleaning(checked, now).warnings.has('A-128')).toBe(false)
    expect(reservationCleaning(checked, now).warnings.has('A-141')).toBe(true)
    expect(reservationCleaning(checked, now).warnings.has('A-143')).toBe(true)
    const unchecked = toggle(checked, false)
    expect(reservationCleaning(unchecked, now).checkouts.get('A-124')).toBe(false)
    expect(reservationCleaning(unchecked, now).warnings.has('A-128')).toBe(true)
    checked.reservations.find(r => r.id === 'A-124')!.end = '2026-12-11'
    expect(reservationCleaning(checked, now).checkouts.get('A-124')).toBe(false)
    expect(() => toggle(checked, true)).toThrow('퇴실 일정이 변경되었습니다.')
  })

  it('preserves legacy cleaning records until the checkout checkbox is set', () => {
    const data = demoWorkspace(now)
    const task = data.tasks.find(task => task.id === 'clean')!
    task.cleaning = { roomIds: ['1', '2', '3'], completedAt: '2026-12-12T00:38' }
    const legacy = reservationCleaning(data, now)
    expect(legacy.checkouts.get('A-124')).toBe(true)
    expect(legacy.warnings.has('A-128')).toBe(false)
    expect(legacy.warnings.has('A-141')).toBe(false)
    const unchecked = applyCommand(data, {
      type: 'setCheckoutCleaning', reservationId: 'A-124', checkoutDay: '2026-12-12', completed: false,
    }, now)
    expect(reservationCleaning(unchecked, now).warnings.has('A-128')).toBe(true)
    expect(reservationCleaning(unchecked, now).warnings.has('A-141')).toBe(false)
  })
})

describe('입실 안내', () => {
  it('stores the checklist state for the specific reservation and rejects a stale arrival date', () => {
    const data = demoWorkspace(now)
    const command = { type: 'setArrivalGuide' as const, reservationId: 'A-128', arrivalDay: '2026-12-12', completed: true }
    const guided = applyCommand(data, command, now)
    expect(guided.arrivalGuide).toEqual({ 'A-128': '2026-12-12' })
    expect(reservationCleaning(guided, now).warnings.has('A-128')).toBe(true)
    expect(applyCommand(guided, { ...command, completed: false }, now).arrivalGuide).toEqual({})
    expect(() => applyCommand(guided, { ...command, arrivalDay: '2026-12-13' }, now)).toThrow('입실 일정이 변경되었습니다.')
  })
})

describe('숙박 중 청소 일정', () => {
  it('saves and edits the time for one reservation-day, excluding arrival and departure', () => {
    const data = demoWorkspace(now)
    const command = { type: 'setStayCleaningTime' as const, reservationId: 'A-142', day: '2026-12-13', time: '14:20' }
    const first = applyCommand(data, command, now)
    const second = applyCommand(first, { ...command, day: '2026-12-14', time: '10:00' }, now)
    const edited = applyCommand(second, { ...command, time: '14:40' }, now)
    expect(edited.stayCleaningTimes).toEqual({ 'A-142': { '2026-12-13': '14:40', '2026-12-14': '10:00' } })
    expect(edited.checkoutCleaning).toEqual(data.checkoutCleaning)
    for (const day of ['2026-12-12', '2026-12-17']) {
      expect(() => applyCommand(data, { ...command, day }, now)).toThrow('청소 시간은 숙박일에만 설정할 수 있습니다.')
    }
    expect(() => applyCommand(data, { ...command, time: '25:00' }, now)).toThrow('10분 단위')
    expect(() => applyCommand(data, { ...command, time: '14:25' }, now)).toThrow('10분 단위')
  })
})

it('uses ten-minute steps for editable times and preserves existing off-grid values', () => {
  const data = demoWorkspace(now)
  data.settings.checkIn = '15:05'
  const reservation = data.reservations.find(row => row.id === 'A-128')!
  reservation.arrival = '15:25'
  expect(() => applyCommand(data, { type: 'setReservationTimes', id: reservation.id, arrival: '15:35' }, now)).toThrow('10분 단위')
  const updated = applyCommand(data, { type: 'setReservationTimes', id: reservation.id, arrival: '15:25', departure: '11:20' }, now)
  expect(updated.reservations.find(row => row.id === reservation.id)).toMatchObject({
    arrivalOverride: '15:25', departureOverride: '11:20',
  })
  const settings = { type: 'saveRooms' as const, values: data.rooms, settings: { ...data.settings, checkOut: '11:30' } }
  expect(applyCommand(data, settings, now).settings.checkIn).toBe('15:05')
  expect(() => applyCommand(data, { ...settings, settings: { ...settings.settings, checkOut: '11:35' } }, now)).toThrow('10분 단위')
})

function legacyWorkspace() {
  const data = demoWorkspace(now)
  data.opening = { at: '2026-12-10T00:00', clean: 0, dirty: 25 }
  for (const task of data.tasks) {
    if (!task.balance) continue
    task.result = { quantity: 10, readyAt: task.balance.at, place: 'onsite' }
    delete task.balance
  }
  data.tasks.find(task => task.id === 'visit')!.plan = { place: 'onsite', quantity: 4, readyAt: '2026-12-17T16:00' }
  return data
}

describe('침구 계획과 실제 기록', () => {
  it('keeps the confirmed 20 sets through three check-ins while displaying their demand', () => {
    const clock = '2026-12-13T17:00'
    const data = demoWorkspace(clock)
    expect(stock(data, '2026-12-11', clock)).toMatchObject({ startingClean: 0, confirmed: 10, clean: 10 })
    expect(stock(data, '2026-12-12', clock)).toMatchObject({ startingClean: 10, confirmed: 20, clean: 20 })
    expect(stock(data, '2026-12-13', clock)).toMatchObject({ planned: 14, clean: 20 })
    expect(stock(data, '2026-12-14', clock)).toMatchObject({ planned: 0, clean: 20 })
  })

  it('preserves a legacy preparation result without counting the unconfirmed plan', () => {
    const original = legacyWorkspace()
    expect(stock(original, '2026-12-17')?.clean).toBe(20)
    const task = original.tasks.find(t => t.id === 'visit')!
    const result = { ...task, result: { quantity: 3, readyAt: '2026-12-17T16:00', place: 'onsite' as const } }
    const recorded = applyCommand(original, { type: 'saveTask', value: result }, now)
    expect(stock(recorded, '2026-12-17')?.clean).toBe(23)
    const repeated = applyCommand(recorded, { type: 'saveTask', value: result }, now)
    expect(stock(repeated, '2026-12-18')).toMatchObject({ planned: 5, clean: 23 })
  })

  it('adds a legacy return on the day it was recorded', () => {
    const original = legacyWorkspace()
    const task = original.tasks.find(t => t.id === 'visit')!
    const recorded = applyCommand(original, { type: 'saveTask', value: {
      ...task, result: { quantity: 4, readyAt: '2026-12-18T16:00', place: 'home' },
    } }, now)
    expect(stock(recorded, '2026-12-09')).toBeNull()
    expect(stock(recorded, '2026-12-17')?.clean).toBe(20)
    expect(stock(recorded, '2026-12-18')).toMatchObject({ clean: 24, planned: 5 })
  })

  it('excludes an unchecked task from linen totals and restores its recorded result when checked again', () => {
    const original = demoWorkspace(now)
    const task = original.tasks.find(t => t.id === 'sample-linen-prep-1')!
    const unchecked = applyCommand(original, { type: 'saveTask', value: { ...task, linen: false } }, now)
    expect(stock(unchecked, '2026-12-10')).toBeNull()
    expect(unchecked.tasks.find(t => t.id === task.id)?.balance).toEqual(task.balance)
    const restored = applyCommand(unchecked, { type: 'saveTask', value: task }, now)
    expect(stock(restored, '2026-12-10')?.clean).toBe(10)
  })

  it('uses the lower count after cleaning and then the next confirmed total', () => {
    const data = demoWorkspace(now)
    const clock = '2026-12-18T20:00'
    const task = data.tasks.find(t => t.id === 'visit')!
    const first = applyCommand(data, { type: 'saveTask', value: {
      ...task, balance: { quantity: 3, at: '2026-12-18T12:00' },
    } }, clock)
    const second = applyCommand(first, { type: 'saveTask', value: {
      ...task, id: 'second-count', date: '2026-12-18', start: null, end: null,
      balance: { quantity: 8, at: '2026-12-18T17:00' },
    } }, clock)
    expect(stock(first, '2026-12-18', clock)).toMatchObject({ confirmed: 3, clean: 3, planned: 5 })
    expect(stock(second, '2026-12-18', clock)).toMatchObject({ confirmed: 8, clean: 8, dirty: null, planned: 5 })
    const zero = applyCommand(second, { type: 'saveTask', value: {
      ...second.tasks.find(t => t.id === 'second-count')!, balance: { quantity: 0, at: '2026-12-18T17:00' },
    } }, clock)
    expect(stock(zero, '2026-12-19', clock)?.clean).toBe(0)
  })
})

describe('브라우저 데모 업데이트', () => {
  const snapshot = (data: ReturnType<typeof demoWorkspace>, version: 1 | 2) => JSON.stringify({
    version,
    data: { ...data, tasks: data.tasks.map(({ linen, ...task }) => ({ ...task, kind: linen ? 'visit' : 'general' })) },
  })

  it('adds traceable sample visits to the old starting count without losing saved operations', async () => {
    const legacy = demoWorkspace(now)
    legacy.opening = { at: '2026-12-10T00:00', clean: 20, dirty: 5 }
    legacy.tasks = legacy.tasks.filter(task => !task.id.startsWith('sample-linen-prep-'))
    legacy.tasks.find(task => task.id === 'visit')!.memo = '호스트가 수정한 메모'
    let saved = snapshot(legacy, 1)
    const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value } }
    const repo = new BrowserRepository(storage, () => { throw new Error('Saved data must be reused') })

    const upgraded = await repo.read()
    expect(upgraded.tasks.slice(2)).toEqual(legacy.tasks)
    expect(upgraded.expenses).toEqual(legacy.expenses)
    expect(upgraded.settlements).toEqual(legacy.settlements)
    expect(stock(upgraded, '2026-12-10')).toMatchObject({ startingClean: 0, prepared: 10, clean: 10 })
    expect(stock(upgraded, '2026-12-12')).toEqual(stock(legacy, '2026-12-12'))
    expect(await repo.read()).toEqual(upgraded)

    legacy.tasks.find(task => task.id === 'visit')!.date = '2026-12-10'
    saved = snapshot(legacy, 1)
    expect(await repo.read()).toEqual(legacy)
  })

  it('converts version two tasks in place, preserving their titles, plans, results and expenses', async () => {
    const data = legacyWorkspace()
    data.tasks.find(task => task.id === 'visit')!.title = '호스트 방문'
    let saved = snapshot(data, 2)
    const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value } }
    const repo = new BrowserRepository(storage, () => { throw new Error('Saved data must be reused') })
    expect(await repo.read()).toEqual(data)
    expect(JSON.parse(saved)).toEqual({ version: 3, data })
  })
})

describe('업무 지출', () => {
  it('stores multiple expenses, retries by ID, and groups by actual payment date', async () => {
    const storage = new Map<string, string>()
    const local = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => { storage.set(key, value) } }
    const repo = new BrowserRepository(local, () => demoWorkspace(now), () => now)
    const expense = { id: 'try-again', taskId: 'visit', description: '세제', amount: 12000, paidOn: '2026-12-31' }
    await repo.execute({ type: 'saveExpense', value: expense })
    await repo.execute({ type: 'saveExpense', value: expense })
    await repo.execute({ type: 'saveExpense', value: { ...expense, id: 'parking', description: '주차비', amount: 5000, paidOn: '2027-01-02' } })
    const reload = new BrowserRepository(local, () => { throw new Error('Saved data must be reused') }, () => now)
    const restored = await reload.read()
    expect(sumExpenses(activeExpenses(restored, 'visit'))).toBe(17000)
    expect(monthlyMetrics(restored, '2026-12', '2026-12-12').outflow).toBe(29000)
    expect(monthlyMetrics(restored, '2027-01', '2026-12-12').outflow).toBe(5000)
    const cancelled = await reload.execute({ type: 'saveTask', value: { ...restored.tasks.find(task => task.id === 'visit')!, status: 'cancelled' } })
    expect(sumExpenses(activeExpenses(cancelled, 'visit'))).toBe(17000)
  })
})

describe('iCal 가져오기', () => {
  it('retains one stay and its user-entered data after reimporting a changed event', () => {
    const feed = (end: string) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:one', 'DTSTART;VALUE=DATE:20261224',
      'DTEND;VALUE=DATE:' + end, 'SUMMARY:Reserved', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const action = (end: string) => ({ type: 'importReservations' as const,
      roomId: '1', filename: 'room.ics', rows: parseCalendar(feed(end), '1'), replaceFuture: false })
    let data = applyCommand(demoWorkspace(now), action('20261226'), now)
    const booking = data.reservations.find(r => r.origin === 'ical')!
    data = applyCommand(data, { type: 'setReservationTimes', id: booking.id, arrival: '14:00' }, now)
    data = applyCommand(data, { type: 'saveSettlement', value: { reservationId: booking.id, revenue: 60000, fee: 3000,
      refund: 0, expected: null, received: null } }, now)
    data = applyCommand(data, action('20261227'), now)
    const imported = data.reservations.filter(r => r.origin === 'ical')
    expect(imported).toHaveLength(1)
    expect(imported[0]).toMatchObject({ state: 'booked', end: '2026-12-27', arrivalOverride: '14:00' })
    expect(data.settlements.find(s => s.reservationId === booking.id)?.revenue).toBe(60000)
  })
})
