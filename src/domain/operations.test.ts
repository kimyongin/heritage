import { describe, expect, it } from 'vitest'
import { demoWorkspace, emptyWorkspace } from '../data/demo'
import { BrowserRepository } from '../data/local'
import { applyCommand } from './commands'
import { reservationCleaning } from './cleaning'
import { parseCalendar } from '../data/ical'
import { activeExpenses, monthlyExpenses, monthlyMetrics, sumExpenses } from './finance'
import { bookingTimes, dayLinen, forecast } from './linen'
import { dayTimeline } from './timeline'
import type { Workspace } from './types'

const now = '2026-12-12T12:00'
const stock = (data: ReturnType<typeof demoWorkspace>, day: string, clock = now) =>
  dayLinen(data, forecast(data, clock), day, clock)

it('puts the day’s operations in time order with actionable deadlines and untimed work at the end', () => {
  const data = demoWorkspace(now)
  const day = '2026-12-12'
  data.tasks = [{ id: 'supplies', title: '비품 채우기', date: day, memo: '수건 두 장', linen: false, status: 'open' }]
  const rows = dayTimeline(data, day, now)
  expect(rows.map(row => row.time)).toEqual(['11:00', '11:00', '14:00', '15:00', '16:00', undefined])
  expect(rows.find(row => row.id === 'departure-A-124')?.instructions).toEqual(['퇴실 후 객실을 청소하고, 다음 입실 15:00 전까지 마치세요.'])
  const arrival = rows.find(row => row.id === 'arrival-A-128')!
  expect(arrival).toMatchObject({
    warning: { message: '입실 전에 직전 퇴실 청소를 완료하세요.' }, instructions: ['입실 전에 체크인 안내를 보내세요.'],
    action: { label: '안내 완료', checked: false },
  })
  expect(rows.at(-1)).toMatchObject({ title: '비품 채우기', instructions: ['수건 두 장'] })
  const cleaned = applyCommand(data, arrival.warning!.command, now)
  expect(dayTimeline(cleaned, day, now).find(row => row.id === 'arrival-A-128')?.warning).toBeUndefined()
  expect(dayTimeline(cleaned, day, now).find(row => row.id === 'departure-A-124')?.action).toMatchObject({ label: '청소 완료', checked: true })
  const guided = applyCommand(cleaned, arrival.action!.command(true), now)
  expect(dayTimeline(guided, day, now).find(row => row.id === 'arrival-A-128')?.action?.checked).toBe(true)
  expect(dayTimeline(data, '2026-12-13', now)).toEqual([])
  const withCleaning = applyCommand(data, { type: 'setStayCleaningTime', reservationId: 'A-142', day: '2026-12-13', time: '10:30' }, now)
  expect(dayTimeline(withCleaning, '2026-12-13', now)).toMatchObject([
    { title: '2호실 숙박 중 청소', time: '10:30', action: { label: '청소 완료', checked: false } },
  ])
})

describe('입실 전 청소', () => {
  it('links the checkout checkbox to the next arrival and honors an explicit uncheck', () => {
    const original = demoWorkspace(now)
    const toggle = (data: typeof original, completed: boolean) => applyCommand(data, {
      type: 'setCheckoutCleaning', reservationId: 'A-124', checkoutDay: '2026-12-12', completed,
    }, now)
    expect(reservationCleaning(original, now).checkouts.get('A-124')).toBe(false)
    expect(reservationCleaning(original, now).warnings.get('A-128')).toEqual({
      reservationId: 'A-124', departure: '2026-12-12T11:00',
    })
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
    const data = olderDemoWorkspace()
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

  it('tracks completion only for the scheduled stay day and keeps the checkout status separate', () => {
    const data = demoWorkspace(now)
    const completion = { type: 'setStayCleaningCompleted' as const, reservationId: 'A-142', day: '2026-12-13', completed: true }
    const schedule = { type: 'setStayCleaningTime' as const, reservationId: completion.reservationId, day: completion.day, time: '14:20' }
    expect(() => applyCommand(data, completion, now)).toThrow('청소 시간을 먼저 추가')
    const scheduled = applyCommand(data, schedule, now)
    const done = applyCommand(scheduled, completion, now)
    expect(done.stayCleaningCompleted).toEqual({ 'A-142': { '2026-12-13': true } })
    expect(done.stayCleaningTimes).toEqual(scheduled.stayCleaningTimes)
    expect(reservationCleaning(done, now)).toEqual(reservationCleaning(scheduled, now))
    const adjusted = applyCommand(done, { ...schedule, time: '15:30' }, now)
    expect(adjusted.stayCleaningCompleted).toEqual(done.stayCleaningCompleted)
    expect(applyCommand(adjusted, { ...completion, completed: false }, now).stayCleaningCompleted?.['A-142']?.['2026-12-13']).toBe(false)
    for (const day of ['2026-12-12', '2026-12-17']) {
      expect(() => applyCommand(done, { ...completion, day }, now)).toThrow('숙박 일정이 변경되었습니다.')
    }
  })
})

it('uses ten-minute steps for editable times and preserves existing off-grid values', () => {
  const data = demoWorkspace(now)
  data.settings.checkIn = '15:05'
  const reservation = data.reservations.find(row => row.id === 'A-128')!
  reservation.arrival = '15:25'
  expect(() => applyCommand(data, { type: 'setReservationTimes', id: reservation.id, arrival: '15:35' }, now)).toThrow('10분 단위')
  const updated = applyCommand(data, { type: 'setReservationTimes', id: reservation.id, arrival: '15:25', departure: '11:20' }, now)
  expect(bookingTimes(updated, updated.reservations.find(row => row.id === reservation.id)!)).toEqual({
    arrival: reservation.start + 'T15:25', departure: reservation.end + 'T11:20',
  })
  const settings = { type: 'saveRooms' as const, values: data.rooms, settings: { ...data.settings, checkOut: '11:30' } }
  expect(applyCommand(data, settings, now).settings.checkIn).toBe('15:05')
  expect(() => applyCommand(data, { ...settings, settings: { ...settings.settings, checkOut: '11:35' } }, now)).toThrow('10분 단위')
})

it('updates one reservation time for its selected day and keeps the other override', () => {
  const data = demoWorkspace(now)
  const reservation = data.reservations.find(row => row.id === 'A-128')!
  const command = { type: 'setReservationTimes' as const, id: reservation.id }
  reservation.arrivalOverride = '16:00'
  reservation.departureOverride = '12:00'
  const updated = applyCommand(data, { ...command, day: reservation.end, departure: data.settings.checkOut }, now)
  expect(updated.reservations.find(row => row.id === reservation.id)).toMatchObject({
    arrivalOverride: '16:00', departureOverride: undefined,
  })
  expect(() => applyCommand(data, { ...command, day: reservation.start, departure: '11:20' }, now)).toThrow('예약 일정이 변경되었습니다.')
  expect(() => applyCommand(data, { ...command, day: reservation.end, arrival: '16:20' }, now)).toThrow('예약 일정이 변경되었습니다.')
})

function olderDemoWorkspace(): Workspace {
  const { linenBalances, ...data } = demoWorkspace(now)
  data.tasks = [
    ...Object.entries(linenBalances ?? {}).map(([date, quantity], index) => ({
      id: 'sample-linen-prep-' + (index + 1), title: '침구 여분 확인', linen: true, date, start: '11:00',
      end: '18:00', memo: '', status: 'done' as const, balance: { quantity, at: date + 'T18:00' },
    })),
    { id: 'clean', title: '객실 청소', linen: false, date: '2026-12-12', start: '12:00', end: null, memo: '퇴실 객실 상태 확인', status: 'done' },
    { id: 'check', title: '비품 점검', linen: false, date: '2026-12-11', start: null, end: null, memo: '', status: 'open' },
    { id: 'visit', title: '침구 준비', linen: true, date: '2026-12-17', start: '11:30', end: '16:00', memo: '2호실 입실 침구 준비', status: 'open' },
    { id: 'backlog', title: '겨울 침구 교체 검토', linen: false, date: null, start: null, end: null, memo: '', status: 'open' },
  ]
  data.expenses = [
    { id: 'e-clean', taskId: 'clean', description: '세탁 세제', amount: 12000, paidOn: '2026-12-12' },
    { id: 'e-parking', taskId: 'clean', description: '주차비', amount: 5000, paidOn: '2026-12-12' },
  ]
  return data
}

function legacyWorkspace() {
  const data = olderDemoWorkspace()
  data.opening = { at: '2026-12-10T00:00', clean: 0, dirty: 25 }
  for (const task of data.tasks) {
    if (!task.balance) continue
    task.title = '침구 세탁'
    task.memo = '데모 예시 · 세탁을 마친 침구 10세트를 준비했습니다.'
    task.result = { quantity: 10, readyAt: task.balance.at, place: 'onsite' }
    delete task.balance
  }
  const visit = data.tasks.find(task => task.id === 'visit')!
  visit.title = '호스트 방문'
  visit.plan = { place: 'onsite', quantity: 4, readyAt: '2026-12-17T16:00' }
  return data
}

describe('침구 계획과 실제 기록', () => {
  it('deducts recorded cleaning use once and keeps later direct counts authoritative', () => {
    const data = demoWorkspace(now)
    const day = '2026-12-12'
    const checkout = { type: 'setCheckoutCleaning' as const, reservationId: 'A-124', checkoutDay: day,
      completed: true, linenUse: { day, quantity: 5 } }
    const withUse = applyCommand(data, checkout, now)
    expect(stock(withUse, day)?.clean).toBe(15)
    expect(stock(withUse, '2026-12-13')?.clean).toBe(15)
    expect(applyCommand(withUse, checkout, now)).toEqual(withUse)
    expect(stock(applyCommand(withUse, { ...checkout, completed: false }, now), day)?.clean).toBe(20)

    const counted = applyCommand(withUse, { type: 'setLinenBalance', day, quantity: 12 }, now)
    expect(stock(applyCommand(counted, checkout, now), day)?.clean).toBe(12)
    const another = applyCommand(counted, { ...checkout, reservationId: 'A-140', linenUse: { day, quantity: 4 } }, now)
    expect(stock(another, day)?.clean).toBe(8)
    expect(stock(applyCommand(another, { ...checkout, completed: false }, now), day)?.clean).toBe(8)
  })

  it('deducts stay cleaning and late checkout cleaning on their usage dates and accepts zero', () => {
    const data = demoWorkspace(now)
    const day = '2026-12-13'
    const lateCheckout = { type: 'setCheckoutCleaning' as const, reservationId: 'A-124', checkoutDay: '2026-12-12',
      completed: true, linenUse: { day, quantity: 3 } }
    const late = applyCommand(data, lateCheckout, now)
    expect(stock(late, '2026-12-12')?.clean).toBe(20)
    expect(stock(late, day)?.clean).toBe(17)
    const schedule = applyCommand(late, { type: 'setStayCleaningTime', reservationId: 'A-142', day, time: '14:00' }, now)
    const complete = { type: 'setStayCleaningCompleted' as const, reservationId: 'A-142', day, completed: true }
    expect(stock(applyCommand(schedule, { ...complete, linenUse: { day, quantity: 0 } }, now), day)?.clean).toBe(17)
    const used = applyCommand(schedule, { ...complete, linenUse: { day, quantity: 18 } }, now)
    expect(stock(used, day)?.clean).toBe(-1)
    expect(stock(applyCommand(used, { ...complete, completed: false }, now), day)?.clean).toBe(17)
    expect(() => applyCommand(schedule, { ...complete, linenUse: { day, quantity: -1 } }, now)).toThrow('0 이상의 정수')
  })

  it('replaces the day balance directly and accepts zero before any prior opening', () => {
    const data = legacyWorkspace()
    const entered = applyCommand(data, { type: 'setLinenBalance', day: '2026-12-09', quantity: 0 }, now)
    expect(stock(entered, '2026-12-08')).toBeNull()
    expect(stock(entered, '2026-12-09')?.clean).toBe(0)
    expect(stock(entered, '2026-12-10')?.clean).toBe(10)
    const updated = applyCommand(entered, { type: 'setLinenBalance', day: '2026-12-11', quantity: 8 }, now)
    expect(stock(updated, '2026-12-11')).toMatchObject({ confirmed: 8, clean: 8 })
    expect(stock(updated, '2026-12-12')?.clean).toBe(8)
    expect(updated.tasks).toEqual(data.tasks)
    expect(() => applyCommand(data, { type: 'setLinenBalance', day: '2026-12-11', quantity: -1 }, now)).toThrow('수량')
  })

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
    const original = olderDemoWorkspace()
    const task = original.tasks.find(t => t.id === 'sample-linen-prep-1')!
    const unchecked = applyCommand(original, { type: 'saveTask', value: { ...task, linen: false } }, now)
    expect(stock(unchecked, '2026-12-10')).toBeNull()
    expect(unchecked.tasks.find(t => t.id === task.id)?.balance).toEqual(task.balance)
    const restored = applyCommand(unchecked, { type: 'saveTask', value: task }, now)
    expect(stock(restored, '2026-12-10')?.clean).toBe(10)
  })

  it('uses the lower count after cleaning and then the next confirmed total', () => {
    const data = olderDemoWorkspace()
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

  it('shows labeled sample expenses this month without adding tasks or changing the empty demo', () => {
    const data = demoWorkspace(now)
    expect(data.reservations.length).toBeGreaterThan(0)
    expect(data.tasks).toEqual([])
    expect(data.expenses).toHaveLength(4)
    expect(data.expenses.every(expense => expense.sample && expense.paidOn.startsWith('2026-12'))).toBe(true)
    expect(demoWorkspace('2027-01-01T08:00').expenses.every(expense => expense.paidOn === '2027-01-01')).toBe(true)
    expect(emptyWorkspace(now).expenses).toEqual([])
    expect(data.linenBalances).toEqual({ '2026-12-10': 10, '2026-12-11': 20 })
  })

  it('clears all tasks and expenses from legacy snapshots without resetting calendar data', async () => {
    for (const version of [1, 2, 3, 4] as const) {
      const data = legacyWorkspace()
      data.linenBalances = { '2026-12-11': 0 }
      data.tasks.find(task => task.id === 'visit')!.memo = '호스트가 수정한 메모'
      data.tasks.push({ id: 'host-task', title: '호스트가 기록한 업무', date: '2026-12-12', linen: false, memo: '', status: 'done' })
      data.expenses.push({ id: 'host-expense', taskId: 'host-task', description: '침구 구입', amount: 25000, paidOn: '2026-12-12' })
      data.checkoutCleaning = { 'A-124': { checkoutDay: '2026-12-12', completed: true } }
      let saved = version === 1 || version === 2 ? snapshot(data, version) : JSON.stringify({ version, data })
      const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value } }
      const repo = new BrowserRepository(storage, () => { throw new Error('Saved data must be reused') }, () => now)
      const upgraded = await repo.read()
      expect(upgraded).toEqual({ ...data, tasks: [], expenses: [], linenBalances: { '2026-12-10': 10, '2026-12-11': 0 } })
      expect(await repo.read()).toEqual(upgraded)
      expect(JSON.parse(saved)).toEqual({ version: 6, data: upgraded })
    }
  })

  it('adds samples just once to existing demos without expenses and keeps user expenses intact', async () => {
    const data = { ...demoWorkspace(now), expenses: [] }
    let saved = JSON.stringify({ version: 5, data })
    const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value } }
    const repo = new BrowserRepository(storage, () => { throw new Error('Saved data must be reused') }, () => now)
    const upgraded = await repo.read()
    expect(upgraded.expenses).toEqual(demoWorkspace(now).expenses)
    await repo.execute({ type: 'removeExpense', id: upgraded.expenses[0].id })
    expect(activeExpenses(await repo.read())).toHaveLength(3)

    const own = { id: 'host-expense', description: '실제 지출', paidOn: '2026-12-12', amount: 5000 }
    saved = JSON.stringify({ version: 5, data: { ...data, expenses: [own] } })
    expect((await repo.read()).expenses).toEqual([own])
    saved = JSON.stringify({ version: 5, data: emptyWorkspace(now) })
    expect((await repo.read()).expenses).toEqual([])
    const imported = { ...data.reservations[0], id: 'ical-reservation', origin: 'ical' }
    saved = JSON.stringify({ version: 5, data: { ...data, reservations: [...data.reservations, imported] } })
    expect((await repo.read()).expenses).toEqual([])
  })
})

describe('업무 지출', () => {
  it('stores multiple expenses, retries by ID, and groups by actual payment date', async () => {
    const storage = new Map<string, string>()
    const local = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => { storage.set(key, value) } }
    const repo = new BrowserRepository(local, () => emptyWorkspace(now), () => now)
    await repo.execute({ type: 'saveTask', value: { id: 'visit', title: '침구 준비', linen: false, date: '2026-12-12', memo: '', status: 'open' } })
    const expense = { id: 'try-again', taskId: 'visit', description: '세제', amount: 12000, paidOn: '2026-12-31' }
    await repo.execute({ type: 'saveExpense', value: expense })
    await repo.execute({ type: 'saveExpense', value: expense })
    await repo.execute({ type: 'saveExpense', value: { ...expense, id: 'parking', description: '주차비', amount: 5000, paidOn: '2027-01-02' } })
    const reload = new BrowserRepository(local, () => { throw new Error('Saved data must be reused') }, () => now)
    const restored = await reload.read()
    expect(sumExpenses(activeExpenses(restored, 'visit'))).toBe(17000)
    expect(monthlyMetrics(restored, '2026-12', '2026-12-12').outflow).toBe(12000)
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

it('shares standalone and linked expenses between payment-month totals without reviving deleted rows', () => {
  const data = { ...demoWorkspace(now), expenses: [] }
  const shared = { id: 'detergent', description: '공용 세제', paidOn: '2026-12-31', amount: 10000, category: 'supplies' as const }
  const cleaning = { id: 'cleaning', description: '외주 청소', paidOn: '2027-01-02', amount: 35000, reservationId: 'A-124' }
  const withShared = applyCommand(data, { type: 'saveExpense', value: shared }, now)
  const withBoth = applyCommand(withShared, { type: 'saveExpense', value: cleaning }, now)
  expect(monthlyExpenses(withBoth, '2026-12')).toEqual([shared])
  expect(monthlyMetrics(withBoth, '2027-01', '2027-01-02').outflow).toBe(35000)
  const edited = { ...cleaning, amount: 42000, paidOn: '2026-12-30' }
  const adjusted = applyCommand(withBoth, { type: 'saveExpense', value: edited }, now)
  expect(monthlyMetrics(adjusted, '2026-12', '2026-12-31').outflow).toBe(52000)
  expect(monthlyMetrics(adjusted, '2027-01', '2027-01-02').outflow).toBe(0)
  const removed = applyCommand(adjusted, { type: 'removeExpense', id: cleaning.id }, now)
  expect(monthlyExpenses(removed, '2026-12')).toEqual([shared])
  expect(() => applyCommand(removed, { type: 'saveExpense', value: edited }, now)).toThrow('삭제된 지출')
})
