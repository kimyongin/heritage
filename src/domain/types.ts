export type Day = string
export type Clock = string
/** ISO local date and time in the property's Asia/Seoul time zone. */
export type Moments = string

export interface Room {
  id: string
  name: string
  linen: number
  color: 'green' | 'blue' | 'purple'
}

export interface Reservation {
  id: string
  roomId: string
  start: Day
  end: Day
  arrival?: Clock
  departure?: Clock
  arrivalOverride?: Clock
  departureOverride?: Clock
  origin: 'demo' | 'ical'
  state: 'booked' | 'blocked' | 'unknown' | 'cancelled'
  importedState?: 'booked' | 'blocked' | 'unknown' | 'cancelled'
  /** Past linen quantities are snapshotted when this reservation is first stored. */
  linen?: number
}

export interface Settlement {
  reservationId: string
  revenue: number | null
  fee: number
  refund: number
  expected: { date: Day; amount: number } | null
  received: { date: Day; amount: number } | null
}

export interface Task {
  id: string
  title: string
  linen: boolean
  date: Day | null
  // Retained for older records that used a work window for laundry.
  start?: Clock | null
  end?: Clock | null
  memo: string
  status: 'open' | 'done' | 'cancelled'
  // Legacy room-cleaning records are read when a checkout has no explicit status.
  cleaning?: { roomIds: string[]; completedAt: Day | Moments | null }
  balance?: { quantity: number; at: Moments }
  plan?: { place: 'onsite' | 'home'; quantity: number; readyAt: Moments }
  result?: { quantity: number; readyAt: Moments; place: 'onsite' | 'home' }
}

export type ExpenseCategory = 'cleaning' | 'supplies' | 'maintenance' | 'utilities' | 'other'

export interface Expense {
  id: string
  taskId?: string
  roomId?: string
  reservationId?: string
  description: string
  amount: number
  paidOn: Day
  category?: ExpenseCategory
  memo?: string
  sample?: boolean
  removed?: boolean
}

export interface LinenOpening {
  at: Moments
  clean: number
  dirty: number
}

export interface CleaningLinenUse {
  day: Day
  quantity: number
  revision: number
}

export interface Workspace {
  rooms: Room[]
  reservations: Reservation[]
  settlements: Settlement[]
  tasks: Task[]
  expenses: Expense[]
  linenBalances?: Record<Day, number>
  // A direct count supersedes any usage for that day recorded before it.
  linenBalanceRevisions?: Record<Day, number>
  linenRevision?: number
  checkoutCleaning?: Record<string, { checkoutDay: Day; completed: boolean; linenUse?: CleaningLinenUse }>
  arrivalGuide?: Record<string, Day>
  stayCleaningTimes?: Record<string, Record<Day, Clock>>
  stayCleaningCompleted?: Record<string, Record<Day, boolean>>
  stayCleaningLinenUse?: Record<string, Record<Day, CleaningLinenUse>>
  opening: LinenOpening | null
  settings: { propertyName: string; checkIn: Clock; checkOut: Clock }
  imports: Record<string, { importedAt: string; filename: string; count: number }>
}
