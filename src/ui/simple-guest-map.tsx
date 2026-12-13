import { useState } from 'react'
import type { MouseEvent } from 'react'
import { ChevronRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { GuidePoint } from '../domain/guest-guide'
import type { ManualRoom } from './appliance-manual-data'
import type { GuestLanguage } from './guest-manual-languages'

const entry = { room: '현관', area: 'entry', tone: 'neutral', bounds: [540, 739, 680, 820] } as const
const rooms = [
  { room: '주방', area: 'kitchen', tone: 'warm', bounds: [50, 52, 337, 304] },
  { room: '식사 공간', area: 'dining', tone: 'warm', bounds: [337, 52, 680, 529] },
  { room: '침실 1', area: 'bedroom1', tone: 'rest', bounds: [680, 52, 1010, 310] },
  { room: '침실 3', area: 'bedroom3', tone: 'rest', bounds: [50, 304, 337, 529] },
  { room: '화장실 1', area: 'bathroom1', tone: 'wet', bounds: [775, 310, 1010, 464] },
  { room: '거실', area: 'living', tone: 'living', bounds: [50, 529, 680, 792] },
  { room: '화장실 2', area: 'bathroom2', tone: 'wet', bounds: [775, 464, 1010, 618] },
  { room: '침실 2', area: 'bedroom2', tone: 'rest', bounds: [680, 618, 1010, 792] },
  entry,
] as const

type Area = ManualRoom | 'other'

const copy = {
  ko: { intro: '방을 선택하면 그 공간의 안내를 볼 수 있습니다.', plan: '간단한 평면도', empty: '이 공간에 등록된 안내가 없습니다.', other: '기타 위치' },
  'zh-CN': { intro: '选择一个房间，查看该区域的使用指南。', plan: '简易平面图', empty: '此区域暂无使用指南。', other: '其他位置' },
  ja: { intro: '部屋を選ぶと、その場所の使い方が表示されます。', plan: 'シンプルな間取り図', empty: 'この場所の案内はまだありません。', other: 'その他の場所' },
  en: { intro: 'Choose a room to see the guides for that space.', plan: 'Simple floor plan', empty: 'No guides are available for this space.', other: 'Other locations' },
} satisfies Record<GuestLanguage, { intro: string; plan: string; empty: string; other: string }>

export function simpleMapCopy(language: GuestLanguage) {
  return copy[language]
}

export function roomAtPoint([x, y]: GuidePoint): Area {
  const inside = ({ bounds: [left, top, right, bottom] }: typeof rooms[number]) =>
    x >= left && x < right && y >= top && y < bottom
  // The entry is part of the open living area on the detailed drawing.
  if (inside(entry)) return entry.room
  return rooms.find(inside)?.room ?? 'other'
}

export interface SimpleMapGuide {
  id: string
  name: string
  area: Area
  icon: LucideIcon
  language: GuestLanguage
}

export function SimpleGuestMap({ guides, language, roomName, onOpen }: {
  guides: SimpleMapGuide[]
  language: GuestLanguage
  roomName: (room: ManualRoom) => string
  onOpen: (event: MouseEvent<HTMLButtonElement>, id: string) => void
}) {
  const [area, setArea] = useState<Area>('거실')
  const ui = copy[language]
  const hasOther = guides.some(guide => guide.area === 'other')
  const activeArea = area === 'other' && !hasOther ? '거실' : area
  const activeGuides = guides.filter(guide => guide.area === activeArea)
  const counts = new Map<Area, number>()
  guides.forEach(guide => counts.set(guide.area, (counts.get(guide.area) ?? 0) + 1))

  return <div className="simple-guest-layout">
    <div className="simple-guest-map" role="group" aria-label={ui.plan}>
      {rooms.map(({ room, area: gridArea, tone }) => <button type="button"
        key={room} className={'simple-guest-room simple-guest-' + tone} style={{ gridArea }}
        aria-pressed={activeArea === room} aria-controls="simple-guest-list" onClick={() => setArea(room)}>
        <span>{roomName(room)}</span>
        {counts.has(room) && <span className="simple-guest-count" aria-hidden="true">{counts.get(room)}</span>}
      </button>)}
      {hasOther && <button type="button" className="simple-guest-room simple-guest-neutral simple-guest-other"
        aria-pressed={activeArea === 'other'} aria-controls="simple-guest-list" onClick={() => setArea('other')}>
        <span>{ui.other}</span><span className="simple-guest-count" aria-hidden="true">{counts.get('other')}</span>
      </button>}
    </div>
    <section className="simple-guest-list" id="simple-guest-list" aria-labelledby="simple-guest-room-title">
      <h3 id="simple-guest-room-title" aria-live="polite">{activeArea === 'other' ? ui.other : roomName(activeArea)}</h3>
      {activeGuides.length ? <ul>
        {activeGuides.map(guide => <li key={guide.id}>
          <button type="button" lang={guide.language} aria-haspopup="dialog" onClick={event => onOpen(event, guide.id)}>
            <guide.icon size={17} aria-hidden="true"/><span>{guide.name}</span><ChevronRight size={16} aria-hidden="true"/>
          </button>
        </li>)}
      </ul> : <p className="muted">{ui.empty}</p>}
    </section>
  </div>
}
