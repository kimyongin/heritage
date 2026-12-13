import type { StoredGuestGuide } from '../domain/guest-guide'

export const floorPlanWidth = 1060
export const floorPlanHeight = 850
const isEmptyDemo = new URLSearchParams(window.location.search).get('demo') === 'empty'
const legacyKey = isEmptyDemo ? 'heritage.floor-plan.empty.v1' : 'heritage.floor-plan.v1'
const databaseName = legacyKey + '.history'
const base64Svg = 'data:image/svg+xml;base64,'
const textSvg = 'data:image/svg+xml;charset=utf-8,'
const changeEvent = 'heritage:floor-plan-changed'

export interface SavedFloorPlan {
  xml: string
  image: string
}

export interface FloorPlanVersion {
  id: number
  planId: number | null
  savedAt: string | null
  kind: 'sample' | 'legacy' | 'save' | 'restore'
  restoredFrom?: number
}

export const sampleFloorPlanVersion: FloorPlanVersion = { id: 0, planId: null, savedAt: null, kind: 'sample' }

export class FloorPlanConflict extends Error {}

let channel: BroadcastChannel | undefined

export function subscribeToFloorPlan(listener: () => void) {
  const messages = getChannel()
  window.addEventListener(changeEvent, listener)
  messages?.addEventListener('message', listener)
  return () => {
    window.removeEventListener(changeEvent, listener)
    messages?.removeEventListener('message', listener)
  }
}

function getChannel() {
  if (!channel && typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(databaseName)
  return channel
}

function notifyFloorPlan() {
  window.dispatchEvent(new Event(changeEvent))
  getChannel()?.postMessage(changeEvent)
}

function readLegacyFloorPlan(): SavedFloorPlan | undefined {
  try {
    const stored = JSON.parse(window.localStorage.getItem(legacyKey) ?? 'null')
    if (typeof stored?.xml === 'string' && typeof stored.image === 'string' && stored.image.startsWith(textSvg)) {
      return { xml: stored.xml, image: stored.image }
    }
  } catch {
    return undefined
  }
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transact<T>(mode: IDBTransactionMode, action: (tx: IDBTransaction) => Promise<T>, stores = ['versions', 'plans']) {
  const opening = window.indexedDB.open(databaseName, 2)
  opening.onupgradeneeded = event => {
    if (event.oldVersion < 1) {
      opening.result.createObjectStore('versions', { keyPath: 'id', autoIncrement: true })
      opening.result.createObjectStore('plans', { autoIncrement: true })
    }
    opening.result.createObjectStore('guides', { keyPath: 'id' })
  }
  const database = await result(opening)
  try {
    database.onversionchange = () => database.close()
    const tx = database.transaction(stores, mode)
    const completed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('Floor plan transaction aborted'))
    })
    const operation = action(tx).catch(error => {
      if (tx.error === null) {
        try { tx.abort() }
        catch { /* The transaction may already have finished. */ }
      }
      throw error
    })
    const [value] = await Promise.all([operation, completed])
    return value
  } finally {
    database.close()
  }
}

async function latestVersion(tx: IDBTransaction) {
  const cursor = await result(tx.objectStore('versions').openCursor(null, 'prev'))
  return (cursor?.value as FloorPlanVersion | undefined) ?? sampleFloorPlanVersion
}

async function readVersion(tx: IDBTransaction, id: number): Promise<FloorPlanVersion | undefined> {
  return id === 0 ? sampleFloorPlanVersion : result(tx.objectStore('versions').get(id))
}

async function readPlan(tx: IDBTransaction, version: FloorPlanVersion): Promise<SavedFloorPlan | undefined> {
  if (version.planId === null) return undefined
  const plan = await result(tx.objectStore('plans').get(version.planId))
  if (!plan) throw new Error('Floor plan snapshot not found')
  return plan
}

async function addVersion(tx: IDBTransaction, change: Omit<FloorPlanVersion, 'id'>) {
  const id = Number(await result(tx.objectStore('versions').add(change)))
  return { ...change, id }
}

let migration: Promise<void> | undefined

function migrateLegacy() {
  if (!migration) {
    const oldPlan = readLegacyFloorPlan()
    if (oldPlan) {
      migration = transact('readwrite', async tx => {
        if ((await latestVersion(tx)).id !== 0) return
        const planId = Number(await result(tx.objectStore('plans').add(oldPlan)))
        await addVersion(tx, { planId, kind: 'legacy', savedAt: null })
      }).catch(error => {
        migration = undefined
        throw error
      })
    } else {
      migration = Promise.resolve()
    }
  }
  return migration
}

export async function readFloorPlan() {
  await migrateLegacy()
  return transact('readonly', async tx => {
    const version = await latestVersion(tx)
    return { version, plan: await readPlan(tx, version) }
  })
}

export async function listFloorPlanVersions(): Promise<FloorPlanVersion[]> {
  await migrateLegacy()
  const versions: FloorPlanVersion[] = await transact('readonly', tx => result(tx.objectStore('versions').getAll()))
  return [...versions.reverse(), sampleFloorPlanVersion]
}

export async function readFloorPlanVersion(id: number) {
  await migrateLegacy()
  return transact('readonly', async tx => {
    const version = await readVersion(tx, id)
    if (!version) throw new Error('Floor plan version not found')
    return readPlan(tx, version)
  })
}

export async function restoreFloorPlan(id: number, expectedCurrent: number) {
  await migrateLegacy()
  const change = await transact('readwrite', async tx => {
    const current = await latestVersion(tx)
    if (expectedCurrent !== current.id) throw new FloorPlanConflict()
    const source = await readVersion(tx, id)
    if (!source) throw new Error('Floor plan version not found')
    if (source.id === current.id) return current
    return addVersion(tx, { planId: source.planId, savedAt: new Date().toISOString(), kind: 'restore', restoredFrom: id })
  })
  notifyFloorPlan()
  return change
}

export async function saveFloorPlan(xml: string, exportedSvg: string, origin: { x: number; y: number } | undefined, expectedCurrent: number) {
  if (!xml || !exportedSvg.startsWith(base64Svg)) throw new Error('Invalid floor plan export')

  const bytes = Uint8Array.from(atob(exportedSvg.slice(base64Svg.length)), character => character.charCodeAt(0))
  const document = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml')
  const svg = document.documentElement
  if (svg.localName !== 'svg' || svg.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Invalid floor plan SVG')

  // draw.io exports the content bounds. Reframe it to the guest overlay's original page.
  const left = origin && Number.isFinite(origin.x) ? -Math.round(origin.x) : 0
  const top = origin && Number.isFinite(origin.y) ? -Math.round(origin.y) : 0
  svg.setAttribute('viewBox', [left, top, floorPlanWidth, floorPlanHeight].join(' '))
  svg.setAttribute('width', String(floorPlanWidth))
  svg.setAttribute('height', String(floorPlanHeight))
  const image = textSvg + encodeURIComponent(new XMLSerializer().serializeToString(svg))
  await migrateLegacy()
  const change = await transact('readwrite', async tx => {
    const current = await latestVersion(tx)
    if (expectedCurrent !== current.id) throw new FloorPlanConflict()
    if ((await readPlan(tx, current))?.xml === xml) return current
    const planId = Number(await result(tx.objectStore('plans').add({ xml, image })))
    return addVersion(tx, { planId, savedAt: new Date().toISOString(), kind: 'save' })
  })
  notifyFloorPlan()
  return change
}

export function listGuestGuides(): Promise<StoredGuestGuide[]> {
  return transact('readonly', tx => result(tx.objectStore('guides').getAll()), ['guides'])
}

export async function saveGuestGuide(guide: StoredGuestGuide) {
  await transact('readwrite', async tx => {
    const store = tx.objectStore('guides')
    const current = await result(store.get(guide.id)) as StoredGuestGuide | undefined
    if (current?.revision !== guide.revision) throw new FloorPlanConflict()
    await result(store.put({ ...guide, revision: crypto.randomUUID() }))
  }, ['guides'])
  notifyFloorPlan()
}
