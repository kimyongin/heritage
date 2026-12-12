import ICAL from 'ical.js'
import { seoulMoment, validDay } from '../domain/dates'
import type { Reservation } from '../domain/types'

export function parseCalendar(source: string, roomId: string): Reservation[] {
  const calendar = new ICAL.Component(ICAL.parse(source))
  if (calendar.name !== 'vcalendar') throw new Error('iCal 캘린더 파일이 아닙니다.')
  const rows = new Map<string, Reservation>()
  for (const component of calendar.getAllSubcomponents('vevent')) {
    if (component.hasProperty('rrule') || component.hasProperty('recurrence-id')) {
      throw new Error('반복 일정은 이 데모에서 가져올 수 없습니다.')
    }
    const event = new ICAL.Event(component)
    if (!event.uid || !event.startDate || !event.endDate) {
      throw new Error('시작일·종료일 또는 일정 식별자가 없는 iCal입니다.')
    }
    const seoul = (time: typeof event.startDate) => time.isDate ? time.toString() :
      time.zone.tzid === 'floating' ? time.toString().slice(0, 16) : seoulMoment(time.toJSDate())
    const start = seoul(event.startDate)
    const end = seoul(event.endDate)
    if (!validDay(start.slice(0, 10)) || !validDay(end.slice(0, 10)) || end.slice(0, 10) <= start.slice(0, 10)) {
      throw new Error('퇴실일은 입실일 이후여야 합니다.')
    }
    const label = (event.summary ?? '').trim()
    const status = String(component.getFirstPropertyValue('status') ?? '').toUpperCase()
    const state = status === 'CANCELLED' ? 'cancelled' :
      /^(reserved|예약됨|예약 확정)$/i.test(label) ? 'booked' :
      /^(airbnb \(not available\)|not available|blocked|이용 불가|예약 불가)$/i.test(label) ? 'blocked' : 'unknown'
    const id = 'ical:' + roomId + ':' + encodeURIComponent(event.uid)
    rows.set(id, { id, roomId, start: start.slice(0, 10), end: end.slice(0, 10), origin: 'ical', state,
      arrival: event.startDate.isDate ? undefined : start.slice(11, 16),
      departure: event.endDate.isDate ? undefined : end.slice(11, 16),
    })
  }
  return [...rows.values()]
}
