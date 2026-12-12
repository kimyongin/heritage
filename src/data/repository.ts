import type { Command } from '../domain/commands'
import type { Workspace } from '../domain/types'

export type { Command } from '../domain/commands'

/** The UI uses this contract only. A remote adapter can translate commands into scoped API/RPC writes. */
export interface HeritageRepository {
  read(): Promise<Workspace>
  execute(command: Command): Promise<Workspace>
  subscribe?(listener: () => void): () => void
}
