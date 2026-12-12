import type { Day, Expense, Reservation, Task } from '../domain/types'

export type Editor =
  | { kind: 'task'; day: Day | null; task?: Task }
  | { kind: 'reservationActions'; reservationId: string; day: Day }
  | { kind: 'expense'; task: Task; expense?: Expense }
  | { kind: 'expenses'; task: Task }
  | { kind: 'bookingTimes'; reservation: Reservation }
  | { kind: 'settlement'; reservation: Reservation }
