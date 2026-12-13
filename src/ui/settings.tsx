import { useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, Download, Settings, Upload } from 'lucide-react'
import { parseCalendar } from '../data/ical'
import type { Command } from '../data/repository'
import { addDays, dayOf, dayLabel } from '../domain/dates'
import type { Workspace } from '../domain/types'
import { Button, Card, Field, TimeField } from './primitives'
import { FloorPlanSettings } from './floor-plan-editor'

export function SettingsPage({ data, run, now }: {
  data: Workspace; run: (command: Command) => Promise<void>; now: string
}) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function save(command: Command, label: string) {
    setMessage('')
    setError('')
    try { await run(command); setMessage(label) }
    catch (error) { setError(error instanceof Error ? error.message : '저장에 실패했습니다.') }
  }
  async function importCalendar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fields = new FormData(form)
    const file = fields.get('calendar')
    if (!(file instanceof File) || !file.name || file.size > 2_000_000) {
      setError('2MB 이하의 iCal 파일을 선택하세요.')
      return
    }
    try {
      const roomId = String(fields.get('roomId'))
      const rows = parseCalendar(await file.text(), roomId)
      await save({ type: 'importReservations', roomId, filename: file.name, rows, replaceFuture: fields.has('replaceFuture') },
        'iCal 일정 ' + rows.length + '건을 처리했습니다.')
    } catch (error) { setError(error instanceof Error ? error.message : 'iCal을 읽을 수 없습니다.') }
  }
  const sample = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hyeritage//Demo//KO', 'BEGIN:VEVENT',
    'UID:heritage-sample-room', 'DTSTAMP:20261212T000000Z',
    'DTSTART;VALUE=DATE:' + addDays(dayOf(now), 12).replaceAll('-', ''),
    'DTEND;VALUE=DATE:' + addDays(dayOf(now), 14).replaceAll('-', ''),
    'SUMMARY:Reserved', 'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n')
  const otherDemo = new URLSearchParams(window.location.search).get('demo') === 'empty'
  const unknown = data.reservations.filter(r => r.state === 'unknown')
  return <div className="settings-grid">
    <Card>
      <div className="section-head"><div><p className="eyebrow">운영 기준</p><h2>숙소와 침구</h2></div><Settings size={20}/></div>
      <form className="editor-form" onSubmit={e => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        void save({ type: 'saveRooms', settings: {
          propertyName: String(fields.get('property')).trim(), checkIn: String(fields.get('checkIn')), checkOut: String(fields.get('checkOut')),
        }, values: data.rooms.map(room => ({ ...room, linen: Number(fields.get('linen-' + room.id)) })) }, '운영 기준을 저장했습니다.')
      }}>
        <Field label="숙소 이름"><input name="property" defaultValue={data.settings.propertyName} maxLength={40} required/></Field>
        <div className="field-grid"><TimeField label="표준 입실 시간" name="checkIn" initial={data.settings.checkIn} required/>
          <TimeField label="표준 퇴실 시간" name="checkOut" initial={data.settings.checkOut} required/></div>
        <h3>호실별 필요 침구</h3>
        <div className="field-grid three">{data.rooms.map(room => <Field key={room.id} label={room.name + ' (세트)'}>
          <input name={'linen-' + room.id} type="number" defaultValue={room.linen} min={1} max={99} step={1} required/>
        </Field>)}</div>
        <div className="actions"><Button type="submit">운영 기준 저장</Button></div>
      </form>
    </Card>
    <Card>
      <div className="section-head"><div><p className="eyebrow">예약 데이터</p><h2>iCal 파일 가져오기</h2></div><CalendarDays size={20}/></div>
      <p className="muted">호실을 선택한 뒤 에어비앤비에서 받은 .ics 파일을 가져오세요.</p>
      <form className="editor-form" onSubmit={importCalendar}>
        <Field label="연결할 호실"><select name="roomId">{data.rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select></Field>
        <Field label="iCal 파일"><input name="calendar" type="file" accept=".ics,.ical,text/calendar" required/></Field>
        <label className="check-field"><input name="replaceFuture" type="checkbox"/>전체 피드입니다. 파일에 빠진 기존 미래 iCal 일정은 취소합니다.</label>
        <Button type="submit" variant="outline"><Upload size={16}/> 가져오기</Button>
      </form>
      <div className="detail-row"><h3>최근 가져오기</h3>
        {data.rooms.filter(room => data.imports[room.id]).map(room => {
          const imported = data.imports[room.id]
          return <p key={room.id} className="muted">{room.name} · {imported.filename} · {imported.count}건 · {dayLabel(dayOf(imported.importedAt))}</p>
        })}
        {!Object.keys(data.imports).length && <p className="muted">가져온 파일이 없습니다.</p>}
      </div>
      <Button size="sm" variant="ghost" asChild><a href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(sample)} download="sample-room.ics"><Download size={15}/> 테스트 iCal 다운로드</a></Button>
    </Card>
    {unknown.length > 0 && <Card>
      <h2>확인이 필요한 일정</h2>
      <p className="muted">유형이 확인되기 전에는 침구 수요와 매출에 포함되지 않습니다.</p>
      {unknown.map(row => <article className="detail-row" key={row.id}>
        <p>{data.rooms.find(room => room.id === row.roomId)?.name} · {dayLabel(row.start)}–{dayLabel(row.end)}</p>
        <div className="actions"><Button size="sm" variant="outline" onClick={() => void save({ type: 'classifyReservation', id: row.id, state: 'booked' }, '예약으로 분류했습니다.')}>예약으로 분류</Button>
          <Button size="sm" variant="outline" onClick={() => void save({ type: 'classifyReservation', id: row.id, state: 'blocked' }, '예약 불가로 분류했습니다.')}>예약 불가로 분류</Button></div>
      </article>)}
    </Card>}
    <FloorPlanSettings/>
    <Card><h2>데모 작업공간</h2><p className="muted">예시와 빈 작업공간은 같은 브라우저에서도 별도로 저장합니다.</p>
      <Button variant="outline" size="sm" asChild><a href={otherDemo ? './' + (window.location.pathname.split('/').at(-1) || '') + '#/' : '?demo=empty#/'} target="_blank" rel="noreferrer">{otherDemo ? '샘플 데모 열기' : '빈 데모 열기'}</a></Button>
    </Card>
    {message && <p role="status" className="inline-info">{message}</p>}
    {error && <p role="alert" className="inline-info warning">{error}</p>}
  </div>
}
