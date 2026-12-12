import { addDays, at, dayOf } from './dates'
import type { CleaningLinenUse, Day, Moments, Reservation, Task, Workspace } from './types'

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
  | { when: Moments; kind: 'ready'; quantity: number; onsite: boolean }
  | { when: Moments; kind: 'cleaningUse'; quantity: number }
  | { when: Moments; kind: 'balance' | 'dayBalance'; quantity: number }
  | { when: Moments; kind: 'opening'; clean: number; dirty: number }
const priority = { opening: 0, checkout: 1, ready: 2, pick: 3, balance: 4, dayBalance: 5, cleaningUse: 6 }

type Stock = { clean: number; dirty: number | null }

export interface Projection {
  opening: (Stock & { at: Moments }) | null
  points: (Stock & { when: Moments; kind: Movement['kind'] })[]
}

export function forecast(data: Workspace, now: Moments): Projection {
  const balances = data.tasks.flatMap(task => task.linen && task.status !== 'cancelled' && task.balance
    ? [task.balance] : [])
  const moves: Movement[] = balances.map(balance => ({ when: balance.at, kind: 'balance', quantity: balance.quantity }))
  for (const [day, quantity] of Object.entries(data.linenBalances ?? {})) {
    moves.push({ when: at(day, '23:59'), kind: 'dayBalance', quantity })
  }
  const addCleaningUse = ({ day, quantity, revision }: CleaningLinenUse) => {
    if (quantity > 0 && revision > (data.linenBalanceRevisions?.[day] ?? 0)) {
      moves.push({ when: at(day, '23:59'), kind: 'cleaningUse', quantity })
    }
  }
  for (const cleaning of Object.values(data.checkoutCleaning ?? {})) {
    if (cleaning.completed && cleaning.linenUse) addCleaningUse(cleaning.linenUse)
  }
  for (const [reservationId, uses] of Object.entries(data.stayCleaningLinenUse ?? {})) {
    for (const [day, use] of Object.entries(uses)) {
      if (data.stayCleaningCompleted?.[reservationId]?.[day]) addCleaningUse(use)
    }
  }
  const firstBalance = moves.map(move => move.when).sort()[0]
  const legacyOpening = data.opening
  const opening = legacyOpening && (!firstBalance || legacyOpening.at <= firstBalance) ? legacyOpening :
    firstBalance ? { at: firstBalance, clean: 0, dirty: null } : null
  const projection: Projection = { opening, points: [] }
  if (!opening) return projection
  if (legacyOpening && legacyOpening.at > opening.at) {
    moves.push({ when: legacyOpening.at, kind: 'opening', clean: legacyOpening.clean, dirty: legacyOpening.dirty })
  }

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
    moves.push({ when: wash.readyAt, kind: 'ready', quantity: wash.quantity, onsite: wash.place === 'onsite' })
  }
  let { clean, dirty } = opening
  for (const move of moves.sort((a, b) => a.when.localeCompare(b.when) || priority[a.kind] - priority[b.kind])) {
    if (move.when < opening.at) continue
    if (move.kind === 'checkout' && dirty !== null) dirty += move.quantity
    if (move.kind === 'opening') {
      clean = move.clean
      dirty = move.dirty
    }
    if (move.kind === 'balance' || move.kind === 'dayBalance') {
      clean = move.quantity
      dirty = null
    }
    if (move.kind === 'cleaningUse') clean -= move.quantity
    if (move.kind === 'pick') {
      if (dirty !== null) dirty = Math.max(0, dirty - move.quantity)
    }
    if (move.kind === 'ready') {
      if (dirty !== null && move.onsite) dirty = Math.max(0, dirty - move.quantity)
      clean += move.quantity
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
    if (next.kind === 'balance' || next.kind === 'dayBalance') confirmed = next.clean
    if (next.kind === 'ready') prepared += change
    point = next
  }
  const arrivals = data.reservations.filter(r => r.state === 'booked' && r.start === day)
  const planned = arrivals.reduce((sum, r) => sum + requiredSets(data, r, now), 0)
  const tone = point.clean < Math.max(1, ...data.rooms.map(room => room.linen)) ? 'amber' : undefined
  return { clean: point.clean, dirty: point.dirty, planned, startingClean, prepared, confirmed, tone }
}
