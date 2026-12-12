import { applyCommand } from '../domain/commands'
import { addDays, at, seoulMoment } from '../domain/dates'
import type { Task, Workspace } from '../domain/types'
import { addSampleExpenses } from './demo'
import type { Command, HeritageRepository } from './repository'

const STORAGE_KEY = 'heritage.workspace.v1'
type LegacyWorkspace = Omit<Workspace, 'tasks'> & {
  tasks: (Omit<Task, 'linen'> & { kind: 'general' | 'visit' })[]
}
const SNAPSHOT_VERSION = 6
type Snapshot = { version: 1 | 2; data: LegacyWorkspace } | { version: 3 | 4 | 5 | 6; data: Workspace }

function resetLegacyTasks(data: Workspace | LegacyWorkspace): Workspace {
  const sampleStay = data.reservations.find(row => row.id === 'A-124' && row.origin === 'demo')
  const linenBalances = { ...data.linenBalances }
  if (sampleStay) {
    // Carry the old demo's reference quantities over as calendar records.
    for (const [index, offset] of [-2, -1].entries()) {
      const date = addDays(sampleStay.end, offset)
      const sample = data.tasks.find(task => task.id === 'sample-linen-prep-' + (index + 1) && task.date === date)
      const quantity = (index + 1) * 10
      const time = at(date, '18:00')
      if (sample?.status === 'done' && (
        (sample.title === '침구 여분 확인' && sample.balance?.quantity === quantity && sample.balance.at === time) ||
        (sample.memo === '데모 예시 · 세탁을 마친 침구 10세트를 준비했습니다.' &&
          sample.result?.quantity === 10 && sample.result.readyAt === time)
      )) linenBalances[date] ??= quantity
    }
  }
  return { ...data, tasks: [], expenses: [], ...(Object.keys(linenBalances).length ? { linenBalances } : {}) }
}

export class BrowserRepository implements HeritageRepository {
  private readonly listeners = new Set<() => void>()

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'>,
    private readonly seed: () => Workspace, private readonly clock: () => string = seoulMoment, private readonly key = STORAGE_KEY) {}

  async read() {
    const saved = this.storage.getItem(this.key)
    if (saved) {
      const snapshot = JSON.parse(saved) as Snapshot
      if (![1, 2, 3, 4, 5, SNAPSHOT_VERSION].includes(snapshot.version) || !snapshot.data) {
        throw new Error('지원하지 않는 브라우저 저장 형식입니다.')
      }
      if (snapshot.version === SNAPSHOT_VERSION) return snapshot.data

      const data = snapshot.version === 5 ? addSampleExpenses(snapshot.data, this.clock()) : resetLegacyTasks(snapshot.data)
      this.persist(data)
      return data
    }
    const data = this.seed()
    this.persist(data)
    return data
  }

  async execute(command: Command) {
    const update = async () => {
      const data = applyCommand(await this.read(), command, this.clock())
      this.persist(data)
      for (const listener of this.listeners) listener()
      return data
    }
    return typeof navigator !== 'undefined' && navigator.locks &&
      (typeof location === 'undefined' || location.protocol !== 'file:')
      ? navigator.locks.request(this.key, update)
      : update()
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    const changed = (event: StorageEvent) => { if (event.key === this.key) listener() }
    if (typeof window !== 'undefined') window.addEventListener('storage', changed)
    return () => {
      this.listeners.delete(listener)
      if (typeof window !== 'undefined') window.removeEventListener('storage', changed)
    }
  }

  private persist(data: Workspace) {
    this.storage.setItem(this.key, JSON.stringify({ version: SNAPSHOT_VERSION, data }))
  }
}
