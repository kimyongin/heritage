import { addDays, at, dayOf } from './dates'
import type { Day, Moments, Reservation, Task, Workspace } from './types'

export function bookingTimes(data: Workspace, reservation: Reservation) {
  return {
    arrival: at(reservation.start, reservation.arrivalOverride ?? reservation.arrival ?? data.settings.checkIn),
    departure: at(reservation.end, reservation.departureOverride ?? reservation.departure ?? data.settings.checkOut),
  }
}

export function requiredSets(data: Workspace, reservation: Reservation, now: Moments) {
  const room = data.rooms.find(room => room.id === reservation.roomId)
  return (bookingTimes(data, reservation).arrival <= now ? reservation.linen : undefined) ?? room?.linen ?? 0
}

export function taskWindow(task: Task) {
  if (!task.date || !task.start || !task.end) return null
  return { start: at(task.date, task.start), end: at(task.date, task.end) }
}

type Movement =
  | { when: Moments; kind: 'checkout'; quantity: number }
  | { when: Moments; kind: 'pick'; quantity: number }
  | { when: Moments; kind: 'ready'; taskId: string; quantity: number; onsite: boolean }
  | { when: Moments; kind: 'balance'; quantity: number }
const priority = { checkout: 0, ready: 1, pick: 2, balance: 3 }

type Stock = { clean: number; dirty: number | null }

export interface Projection {
  opening: (Stock & { at: Moments }) | null
  points: (Stock & { when: Moments; kind: Movement['kind'] })[]
  prepared: Map<string, number>
}

export function forecast(data: Workspace, now: Moments): Projection {
  const balances = data.tasks.flatMap(task => task.linen && task.status !== 'cancelled' && task.balance
    ? [task.balance] : [])
  const firstBalance = balances.reduce<Task['balance']>((first, balance) =>
    !first || balance.at < first.at ? balance : first, undefined)
  const opening = data.opening ?? (firstBalance ? { at: firstBalance.at, clean: 0, dirty: null } : null)
  const projection: Projection = { opening, points: [], prepared: new Map() }
  if (!opening) return projection

  const moves: Movement[] = balances.map(balance => ({ when: balance.at, kind: 'balance', quantity: balance.quantity }))
  for (const reservation of data.reservations) {
    if (reservation.state !== 'booked') continue
    const { departure } = bookingTimes(data, reservation)
    const quantity = requiredSets(data, reservation, now)
    moves.push({ when: departure, kind: 'checkout', quantity })
  }
  for (const task of data.tasks) {
    if (task.balance) continue
    const window = task.linen && taskWindow(task)
    if (!window) continue
    const wash = task.result
    if (!wash || wash.quantity === 0 || wash.readyAt < opening.at) continue
    if (wash.place === 'home' && window.end >= opening.at) {
      moves.push({ when: window.end, kind: 'pick', quantity: wash.quantity })
    }
    moves.push({ taskId: task.id, when: wash.readyAt, kind: 'ready', quantity: wash.quantity, onsite: wash.place === 'onsite' })
  }
  let { clean, dirty } = opening
  for (const move of moves.sort((a, b) => a.when.localeCompare(b.when) || priority[a.kind] - priority[b.kind])) {
    if (move.when < opening.at) continue
    if (move.kind === 'checkout' && dirty !== null) dirty += move.quantity
    if (move.kind === 'balance') {
      clean = move.quantity
      dirty = null
    }
    if (move.kind === 'pick') {
      if (dirty !== null) dirty = Math.max(0, dirty - move.quantity)
    }
    if (move.kind === 'ready') {
      if (dirty !== null && move.onsite) dirty = Math.max(0, dirty - move.quantity)
      clean += move.quantity
      projection.prepared.set(move.taskId, move.quantity)
    }
    projection.points.push({ when: move.when, kind: move.kind, clean, dirty })
  }
  return projection
}

export function dayLinen(data: Workspace, result: Projection, day: Day, now: Moments) {
  if (!result.opening || day < dayOf(result.opening.at)) return null
  const start = at(day, '00:00')
  const end = at(addDays(day, 1), '00:00')
  const startIndex = result.points.findLastIndex(point => point.when < start)
  let point = result.points[startIndex] ?? result.opening
  const startingClean = point.clean
  let prepared = 0
  let confirmed: number | undefined
  for (let index = startIndex + 1; index < result.points.length; index++) {
    const next = result.points[index]
    if (next.when >= end) break
    const change = next.clean - point.clean
    if (next.kind === 'balance') confirmed = next.clean
    if (next.kind === 'ready') prepared += change
    point = next
  }
  const arrivals = data.reservations.filter(r => r.state === 'booked' && r.start === day)
  const planned = arrivals.reduce((sum, r) => sum + requiredSets(data, r, now), 0)
  const tone = point.clean < Math.max(1, ...data.rooms.map(room => room.linen)) ? 'amber' : 'green'
  return { clean: point.clean, dirty: point.dirty, planned, startingClean, prepared, confirmed, tone }
}
