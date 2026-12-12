import { dayOf, validClock, validDay, validMoment } from './dates'
import { bookingTimes, taskWindow } from './linen'
import type { Clock, Day, Expense, Reservation, Room, Settlement, Task, Workspace } from './types'

export type Command =
  | { type: 'saveTask'; value: Task }
  | { type: 'setLinenBalance'; day: Day; quantity: number }
  | { type: 'setCheckoutCleaning'; reservationId: string; checkoutDay: string; completed: boolean }
  | { type: 'setArrivalGuide'; reservationId: string; arrivalDay: string; completed: boolean }
  | { type: 'setStayCleaningTime'; reservationId: string; day: Day; time: Clock }
  | { type: 'setStayCleaningCompleted'; reservationId: string; day: Day; completed: boolean }
  | { type: 'saveExpense'; value: Expense }
  | { type: 'removeExpense'; id: string }
  | { type: 'saveSettlement'; value: Settlement }
  | { type: 'saveRooms'; values: Room[]; settings: Workspace['settings'] }
  | { type: 'classifyReservation'; id: string; state: Reservation['state'] }
  | { type: 'setReservationTimes'; id: string; day?: Day; arrival?: Clock; departure?: Clock }
  | { type: 'importReservations'; roomId: string; filename: string; rows: Reservation[]; replaceFuture: boolean }

function replace<T>(records: T[], value: T, key: (record: T) => string): T[] {
  const id = key(value)
  return records.some(row => key(row) === id)
    ? records.map(row => key(row) === id ? value : row)
    : [...records, value]
}

function requireThat(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message)
}

const whole = (n: number, maximum = 999) => Number.isSafeInteger(n) && n >= 0 && n <= maximum
const money = (n: number) => whole(n, 1_000_000_000)
const validInputClock = (time: Clock, previous?: Clock) => validClock(time) && (time === previous || time.endsWith('0'))

export function applyCommand(data: Workspace, command: Command, now: string): Workspace {
  const next = structuredClone(data)
  switch (command.type) {
    case 'saveTask': {
      const task = structuredClone(command.value)
      requireThat(task.title.trim(), '업무 제목을 입력하세요.')
      requireThat(!task.date || validDay(task.date), '업무 날짜를 확인하세요.')
      requireThat((!task.start || validClock(task.start)) && (!task.end || validClock(task.end)), '업무 시간을 확인하세요.')
      requireThat(!task.start || !task.end || task.start < task.end, '종료 시간은 시작 시간보다 늦어야 합니다.')
      if (task.linen) {
        requireThat(task.date, '침구 업무 날짜를 선택하세요.')
        if (task.balance) {
          requireThat(whole(task.balance.quantity) && validMoment(task.balance.at) && task.balance.at <= now,
            '침구 수량은 업무가 끝난 뒤에 기록하세요.')
          requireThat(dayOf(task.balance.at) >= task.date, '침구 업무 날짜를 확인하세요.')
        }
        const range = taskWindow(task)
        if (!task.balance && task.plan && !task.result) {
          requireThat(range, '기존 침구 계획의 시작·종료 시간을 확인하세요.')
          requireThat(whole(task.plan.quantity) && validMoment(task.plan.readyAt), '예정 수량과 준비 시각을 확인하세요.')
          requireThat(task.plan.place === 'home' ? task.plan.readyAt > range.end :
            task.plan.readyAt > range.start && task.plan.readyAt <= range.end,
          '현장 준비는 업무 시간에, 집 세탁 반입은 업무 종료 뒤에 기록하세요.')
        }
        if (!task.balance && task.result) {
          requireThat(range, '기존 침구 기록의 시작·종료 시간을 확인하세요.')
          requireThat(whole(task.result.quantity) && validMoment(task.result.readyAt), '실제 준비 수량과 시각을 확인하세요.')
          requireThat(task.result.place === 'home' ? task.result.readyAt > range.end : task.result.readyAt >= range.start,
            '업무 시간에 맞춰 준비 또는 반입 시각을 확인하세요.')
        }
      }
      next.tasks = replace(next.tasks, task, item => item.id)
      return next
    }
    case 'setLinenBalance': {
      requireThat(validDay(command.day), '침구 기록 날짜를 확인하세요.')
      requireThat(whole(command.quantity), '깨끗한 여분 수량을 확인하세요.')
      next.linenBalances = { ...next.linenBalances, [command.day]: command.quantity }
      return next
    }
    case 'setCheckoutCleaning': {
      const reservation = next.reservations.find(row => row.id === command.reservationId)
      requireThat(reservation?.state === 'booked' && reservation.end === command.checkoutDay, '퇴실 일정이 변경되었습니다.')
      next.checkoutCleaning = {
        ...next.checkoutCleaning,
        [reservation.id]: { checkoutDay: command.checkoutDay, completed: command.completed },
      }
      return next
    }
    case 'setArrivalGuide': {
      const reservation = next.reservations.find(row => row.id === command.reservationId)
      requireThat(reservation?.state === 'booked' && reservation.start === command.arrivalDay, '입실 일정이 변경되었습니다.')
      if (command.completed) {
        next.arrivalGuide = { ...next.arrivalGuide, [reservation.id]: command.arrivalDay }
      } else if (next.arrivalGuide) {
        delete next.arrivalGuide[reservation.id]
      }
      return next
    }
    case 'setStayCleaningTime':
    case 'setStayCleaningCompleted': {
      const reservation = next.reservations.find(row => row.id === command.reservationId)
      requireThat(reservation?.state === 'booked' && validDay(command.day) &&
        reservation.start < command.day && command.day < reservation.end, command.type === 'setStayCleaningTime'
        ? '청소 시간은 숙박일에만 설정할 수 있습니다.' : '숙박 일정이 변경되었습니다.')
      const previous = next.stayCleaningTimes?.[reservation.id]?.[command.day]
      if (command.type === 'setStayCleaningCompleted') {
        requireThat(previous, '예약에 청소 시간을 먼저 추가하세요.')
        next.stayCleaningCompleted = {
          ...next.stayCleaningCompleted,
          [reservation.id]: { ...next.stayCleaningCompleted?.[reservation.id], [command.day]: command.completed },
        }
        return next
      }
      requireThat(validInputClock(command.time, previous), '청소 시간을 10분 단위로 선택하세요.')
      next.stayCleaningTimes = {
        ...next.stayCleaningTimes,
        [reservation.id]: { ...next.stayCleaningTimes?.[reservation.id], [command.day]: command.time },
      }
      return next
    }
    case 'saveExpense': {
      const expense = command.value
      const previous = next.expenses.find(item => item.id === expense.id)
      requireThat(next.tasks.some(task => task.id === expense.taskId), '지출을 연결할 업무가 없습니다.')
      requireThat(!previous || previous.taskId === expense.taskId, '지출의 업무를 바꿀 수 없습니다.')
      requireThat(expense.description.trim() && money(expense.amount) && expense.amount > 0 && validDay(expense.paidOn),
        '지출 내역, 0원보다 큰 금액, 실제 지출일을 입력하세요.')
      next.expenses = replace(next.expenses, structuredClone(expense), item => item.id)
      return next
    }
    case 'removeExpense': {
      const expense = next.expenses.find(item => item.id === command.id)
      if (expense) expense.removed = true
      return next
    }
    case 'saveSettlement': {
      const settlement = command.value
      requireThat(next.reservations.some(r => r.id === settlement.reservationId), '예약을 찾을 수 없습니다.')
      requireThat((settlement.revenue === null || money(settlement.revenue)) && money(settlement.fee) && money(settlement.refund),
        '예약 금액은 0원 이상의 정수로 입력하세요.')
      for (const payment of [settlement.expected, settlement.received]) {
        requireThat(!payment || (validDay(payment.date) && money(payment.amount)), '입금액과 입금일을 함께 입력하세요.')
      }
      next.settlements = replace(next.settlements, structuredClone(settlement), row => row.reservationId)
      return next
    }
    case 'saveRooms': {
      requireThat(command.values.every(room => room.name.trim() && whole(room.linen, 99) && room.linen > 0), '호실명과 침구 수량을 확인하세요.')
      requireThat(command.settings.propertyName.trim(), '숙소 이름을 입력하세요.')
      const previousSettings = next.settings
      requireThat(validInputClock(command.settings.checkIn, previousSettings.checkIn) &&
        validInputClock(command.settings.checkOut, previousSettings.checkOut), '기본 입실·퇴실 시간을 10분 단위로 선택하세요.')
      next.reservations.forEach(r => {
        const times = bookingTimes(next, r)
        if (times.arrival <= now) {
          r.arrival ??= previousSettings.checkIn
          r.departure ??= previousSettings.checkOut
        } else r.linen = command.values.find(room => room.id === r.roomId)?.linen
      })
      next.rooms = structuredClone(command.values)
      next.settings = { ...command.settings }
      return next
    }
    case 'classifyReservation': {
      const row = next.reservations.find(r => r.id === command.id)
      requireThat(row, '예약을 찾을 수 없습니다.')
      row.state = command.state
      return next
    }
    case 'setReservationTimes': {
      const row = next.reservations.find(r => r.id === command.id)
      requireThat(row, '예약을 찾을 수 없습니다.')
      const { arrival, departure, day } = command
      if (day) {
        requireThat(row.state === 'booked' && (arrival === undefined || row.start === day) &&
          (departure === undefined || row.end === day), '예약 일정이 변경되었습니다.')
      }
      const previous = bookingTimes(next, row)
      requireThat((arrival === undefined || validInputClock(arrival, previous.arrival.slice(11))) &&
        (departure === undefined || validInputClock(departure, previous.departure.slice(11))), '입실·퇴실 시간을 10분 단위로 선택하세요.')
      if (arrival !== undefined) row.arrivalOverride = arrival === (row.arrival ?? next.settings.checkIn) ? undefined : arrival
      if (departure !== undefined) row.departureOverride = departure === (row.departure ?? next.settings.checkOut) ? undefined : departure
      return next
    }
    case 'importReservations': {
      const room = next.rooms.find(room => room.id === command.roomId)
      requireThat(room, '호실을 찾을 수 없습니다.')
      for (const row of command.rows) {
        requireThat(row.roomId === room.id && row.origin === 'ical' && validDay(row.start) && validDay(row.end) && row.start < row.end, '올바르지 않은 iCal 기간입니다.')
        const previous = next.reservations.find(item => item.id === row.id)
        const preservedState = previous && previous.state !== previous.importedState && previous.state !== 'cancelled'
        const state = row.state === 'cancelled' ? 'cancelled' : preservedState ? previous.state : row.state
        next.reservations = replace(next.reservations, {
          ...row, state, importedState: row.state,
          arrivalOverride: previous?.arrivalOverride, departureOverride: previous?.departureOverride,
          linen: previous?.linen ?? room.linen,
        }, r => r.id)
      }
      if (command.replaceFuture) {
        const ids = new Set(command.rows.map(r => r.id))
        next.reservations.filter(r => r.roomId === room.id && r.origin === 'ical' && r.start >= dayOf(now) && !ids.has(r.id))
          .forEach(r => { r.state = 'cancelled' })
      }
      next.imports[room.id] = { importedAt: now, filename: command.filename, count: command.rows.length }
      return next
    }
  }
}
