import type { Day, Expense, Reservation, Task } from '../domain/types'

export type Editor =
  | { kind: 'task'; task: Task }
  | { kind: 'linenBalance'; day: Day }
  | { kind: 'dayTimeline'; day: Day }
  | { kind: 'reservationActions'; reservationId: string; day: Day }
  | { kind: 'expense'; task?: Task; expense?: Expense; onSaved?: (paidOn: Day) => void }
  | { kind: 'expenses'; task: Task }
  | { kind: 'settlement'; reservation: Reservation }
