import { applyCommand } from '../domain/commands'
import { seoulMoment } from '../domain/dates'
import type { Task, Workspace } from '../domain/types'
import { upgradeDemoLinenHistory } from './demo'
import type { Command, HeritageRepository } from './repository'

const STORAGE_KEY = 'heritage.workspace.v1'
type LegacyWorkspace = Omit<Workspace, 'tasks'> & {
  tasks: (Omit<Task, 'linen'> & { kind: 'general' | 'visit' })[]
}
type Snapshot = { version: 1 | 2; data: LegacyWorkspace } | { version: 3; data: Workspace }

export class BrowserRepository implements HeritageRepository {
  private readonly listeners = new Set<() => void>()

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'>,
    private readonly seed: () => Workspace, private readonly clock: () => string = seoulMoment, private readonly key = STORAGE_KEY) {}

  async read() {
    const saved = this.storage.getItem(this.key)
    if (saved) {
      const snapshot = JSON.parse(saved) as Snapshot
      if ((snapshot.version !== 1 && snapshot.version !== 2 && snapshot.version !== 3) || !snapshot.data) {
        throw new Error('지원하지 않는 브라우저 저장 형식입니다.')
      }
      if (snapshot.version !== 3) {
        const migrated: Workspace = {
          ...snapshot.data,
          tasks: snapshot.data.tasks.map(({ kind, ...task }) => ({ ...task, linen: kind === 'visit' })),
        }
        const data = snapshot.version === 1 && this.key === STORAGE_KEY ? upgradeDemoLinenHistory(migrated) : migrated
        this.persist(data)
        return data
      }
      return snapshot.data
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
    this.storage.setItem(this.key, JSON.stringify({ version: 3, data }))
  }
}
