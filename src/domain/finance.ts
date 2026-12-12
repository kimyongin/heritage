import { addDays, daysBetween, monthOf, moveMonth } from './dates'
import type { Expense, ExpenseCategory, Workspace } from './types'

export const expenseCategories = {
  cleaning: '청소·세탁', supplies: '침구·비품', maintenance: '시설관리', utilities: '공과금', other: '기타',
} satisfies Record<ExpenseCategory, string>

export function activeExpenses(data: Workspace, taskId?: string): Expense[] {
  return data.expenses.filter(row => !row.removed && (taskId === undefined || taskId === row.taskId))
}

export const sumExpenses = (items: Expense[]) => items.reduce((sum, row) => sum + row.amount, 0)

export function monthlyExpenses(data: Workspace, month: string) {
  return activeExpenses(data).filter(row => monthOf(row.paidOn) === month)
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn))
}

export function monthlyMetrics(data: Workspace, month: string, today: string) {
  const first = month + '-01'
  const after = moveMonth(first, 1)
  const nights = new Set<string>()
  const blocked = new Set<string>()
  let gross = 0, fees = 0, refunds = 0, missing = 0, priced = 0
  for (const booking of data.reservations) {
    if (booking.state !== 'booked' && booking.state !== 'blocked') continue
    const days = daysBetween(booking.start, booking.end)
    const from = booking.start > first ? booking.start : first
    const until = booking.end < after ? booking.end : after
    if (until <= from || days <= 0) continue
    for (let day = from; day < until; day = addDays(day, 1)) {
      const key = booking.roomId + ':' + day
      if (booking.state === 'blocked') blocked.add(key)
      else nights.add(key)
    }
    if (booking.state === 'blocked') continue
    const settlement = data.settlements.find(row => row.reservationId === booking.id)
    if (settlement?.revenue === null || settlement?.revenue === undefined) { missing++; continue }
    const offset = daysBetween(booking.start, from)
    const length = daysBetween(from, until)
    const part = (amount: number) => Math.floor(amount * (offset + length) / days) - Math.floor(amount * offset / days)
    gross += part(settlement.revenue)
    fees += part(settlement.fee)
    refunds += part(settlement.refund)
    priced += length
  }

  const expenses = monthlyExpenses(data, month)
  const outflow = sumExpenses(expenses)
  const payments = data.settlements.reduce((totals, row) => {
    if (row.received && monthOf(row.received.date) === month) totals.inflow += row.received.amount
    if (!row.received && row.expected && monthOf(row.expected.date) === month &&
      data.reservations.some(r => r.id === row.reservationId && r.state === 'booked')) totals.expected += row.expected.amount
    return totals
  }, { inflow: 0, expected: 0 })
  const capacity = daysBetween(first, after) * data.rooms.length - [...blocked].filter(key => !nights.has(key)).length
  const monthTasks = data.tasks.filter(task => task.date?.startsWith(month) && task.status !== 'cancelled')
  return { ...payments, nights: nights.size, occupancy: capacity > 0 ? Math.round(nights.size / capacity * 100) : 0,
    gross, fees, refunds, outflow, missing, expenses,
    adr: priced ? Math.round((gross - refunds) / priced) : 0,
    profit: gross - fees - refunds - outflow, cash: payments.inflow - outflow,
    completed: monthTasks.filter(task => task.status === 'done' || (task.linen && (task.balance || task.result))).length,
    overdue: monthTasks.filter(task => task.status === 'open' && !(task.linen && (task.balance || task.result)) && task.date! < today).length,
    backlog: data.tasks.filter(task => task.status === 'open' && !task.date).length }
}
