import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import sampleFloorPlanImage from '../assets/floor-plan/hyeritage.svg'
import { floorPlanHeight, floorPlanWidth, listGuestGuides, readFloorPlan, subscribeToFloorPlan } from '../data/floor-plan'
import type { StoredGuestGuide } from '../domain/guest-guide'

const roomLabels = [
  { name: '주방', point: [227, 165] },
  { name: '침실 3', point: [235, 472] },
  { name: '거실', point: [128, 557] },
  { name: '침실 1', point: [898, 258] },
  { name: '화장실 1', point: [858, 369] },
  { name: '화장실 2', point: [857, 529] },
  { name: '침실 2', point: [945, 758] },
  { name: '식사 공간', point: [499, 388] },
  { name: '현관', point: [578, 813] },
] as const

export function planPosition([x, y]: readonly [number, number]): CSSProperties {
  return { left: (x / floorPlanWidth * 100) + '%', top: (y / floorPlanHeight * 100) + '%' }
}

export function planButtonPosition(point: readonly [number, number]): CSSProperties {
  const [x, y] = point
  const horizontal = x < 130 ? '0' : x > floorPlanWidth - 130 ? '-100%' : '-50%'
  const vertical = y < 24 ? '0' : y > floorPlanHeight - 24 ? '-100%' : '-50%'
  return { ...planPosition(point), transform: 'translate(' + horizontal + ', ' + vertical + ')' }
}

export function useGuideMap() {
  const [image, setImage] = useState(sampleFloorPlanImage)
  const [guides, setGuides] = useState<StoredGuestGuide[]>([])
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let generation = 0
    function refresh() {
      const request = ++generation
      void Promise.all([readFloorPlan(), listGuestGuides()]).then(([{ plan }, stored]) => {
        if (request !== generation) return
        setImage(plan?.image ?? sampleFloorPlanImage)
        setGuides(stored)
        setUnavailable(false)
      }).catch(() => {
        if (request === generation) setUnavailable(true)
      })
    }

    const unsubscribe = subscribeToFloorPlan(refresh)
    refresh()
    return () => { generation++; unsubscribe() }
  }, [])

  return { image, guides, unavailable }
}

export function GuideMap({ image, label, roomName = name => name, children }: {
  image: string; label: string; roomName?: (name: typeof roomLabels[number]['name']) => string; children: ReactNode
}) {
  return <div className="floor-plan-scroll" tabIndex={0} role="region" aria-label={label}>
    <div className="floor-plan">
      <img className="floor-plan-image" src={image} width={floorPlanWidth} height={floorPlanHeight} alt=""/>
      {roomLabels.map(({ name, point }) => <span key={name} className="floor-plan-label" style={planPosition(point)}>
        {roomName(name)}
      </span>)}
      {children}
    </div>
  </div>
}
