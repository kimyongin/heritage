import type { Clock, Day, Moments } from './types'

const formatSeoul = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function seoulMoment(now = new Date()): Moments {
  const info = Object.fromEntries(formatSeoul.formatToParts(now).map(p => [p.type, p.value]))
  return info.year + '-' + info.month + '-' + info.day + 'T' + info.hour + ':' + info.minute
}

export const dayOf = (value: Moments): Day => value.slice(0, 10)
export const monthOf = (day: Day): string => day.slice(0, 7)
export const at = (day: Day, time: Clock): Moments => day + 'T' + time
export const money = (value: number): string => new Intl.NumberFormat('ko-KR').format(value) + '원'

const utcDate = (day: Day) => new Date(day + 'T00:00:00Z')
export const dayNumber = (day: Day) => Number(day.slice(8, 10))
export const weekday = (day: Day) => utcDate(day).getUTCDay()
export const weekdays = ['일', '월', '화', '수', '목', '금', '토']
export const dayLabel = (day: Day) => Number(day.slice(5, 7)) + '월 ' + dayNumber(day) + '일'
export const monthLabel = (month: string) => month.slice(0, 4) + '년 ' + Number(month.slice(5, 7)) + '월'
export const fullDayLabel = (day: Day) => dayLabel(day) + ' ' + weekdays[weekday(day)] + '요일'

export function addDays(day: Day, amount: number): Day {
  const date = utcDate(day)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export function moveMonth(day: Day, amount: number): Day {
  const date = utcDate(monthOf(day) + '-01')
  date.setUTCMonth(date.getUTCMonth() + amount)
  return date.toISOString().slice(0, 10)
}

export const startOfWeek = (day: Day) => addDays(day, -weekday(day))
export const daysBetween = (start: Day, end: Day) => Math.round((utcDate(end).getTime() - utcDate(start).getTime()) / 86400000)

export function weeksInMonth(day: Day): Day[] {
  const first = monthOf(day) + '-01'
  const count = Math.ceil((weekday(first) + daysBetween(first, moveMonth(first, 1))) / 7)
  return Array.from({ length: count }, (_, i) => addDays(startOfWeek(first), 7 * i))
}

export function validDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const parsed = utcDate(day)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day
}

export const validClock = (time: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
export const validMoment = (value: string) => value.length === 16 && value[10] === 'T' && validDay(value.slice(0, 10)) && validClock(value.slice(11))

// Untimed past work identifies the day, without assuming an hour.
export function taskRecordTime(date: Day, now: Moments) {
  const today = dayOf(now)
  if (date > today) return null
  return date === today ? now : date
}

export function minutesBetween(start: Moments, end: Moments) {
  return (Date.parse(end + '+09:00') - Date.parse(start + '+09:00')) / 60000
}

export function addMinutes(moment: Moments, minutes: number): Moments {
  return seoulMoment(new Date(Date.parse(moment + '+09:00') + minutes * 60000))
}
