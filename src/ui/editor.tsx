import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { at, dayLabel, dayOf, money, taskRecordTime } from '../domain/dates'
import { activeExpenses, sumExpenses } from '../domain/finance'
import { reservationCleaning } from '../domain/cleaning'
import type { Moments, Task, Workspace } from '../domain/types'
import type { Command } from '../data/repository'
import type { Editor } from './contracts'
import { Button, Dialog, Field, TimeField } from './primitives'
import { cleaningWarning, guideCompleted, ReservationCompletion, stayDayLabel } from './reservation'

const value = (form: FormData, key: string) => String(form.get(key) ?? '').trim()
const numeric = (form: FormData, key: string) => Number(value(form, key))
const id = () => crypto.randomUUID()

interface EditorProps {
  editor: Editor; data: Workspace; now: Moments; run: (command: Command) => Promise<void>
  onClose: () => void; edit: (value: Editor) => void; selectDate: (day: string) => void
}

function SaveForm({ onSubmit, onClose, children, backLabel = '취소' }: {
  onSubmit: (values: FormData) => Promise<void>; onClose: () => void; children: ReactNode; backLabel?: string
}) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const fields = new FormData(event.currentTarget)
    setSaving(true)
    setError('')
    try { await onSubmit(fields) }
    catch (error) { setError(error instanceof Error ? error.message : '저장하지 못했습니다.') }
    finally { setSaving(false) }
  }
  return <form className="editor-form" onSubmit={submit}>{children}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions"><Button variant="outline" disabled={saving} onClick={onClose}>{backLabel}</Button>
      <Button type="submit" disabled={saving}>{saving ? '저장 중' : '저장'}</Button></div>
  </form>
}

const MoneyInput = ({ name, label, initial, minimum = 0, required = false }: {
  name: string; label: string; initial?: number | null; minimum?: number; required?: boolean
}) => <Field label={label}><input name={name} type="number" inputMode="numeric" defaultValue={initial ?? ''} min={minimum} max={1000000000} step={1} required={required}/></Field>

function TaskEditor(props: EditorProps & { editor: Extract<Editor, { kind: 'task' }> }) {
  const { editor, run, onClose, selectDate, now } = props
  const item = editor.task
  const [linen, setLinen] = useState(item?.linen ?? false)
  const date = item?.date ?? editor.day ?? ''
  const showLinenFields = linen && item?.status !== 'cancelled'
  function build(form: FormData): Task {
    const on = value(form, 'date')
    const workTime = on ? taskRecordTime(on, now) : null
    const dateUnchanged = on === (item?.date ?? '')
    const balanceTime = workTime?.length === 10 ? at(workTime, '23:59') : workTime
    const balance = showLinenFields && value(form, 'balanceQuantity') !== ''
      ? { quantity: numeric(form, 'balanceQuantity'), at: (dateUnchanged ? item?.balance?.at : undefined) ?? balanceTime ?? '' }
      : item?.balance
    return { ...item, id: item?.id ?? id(), linen, title: value(form, 'title'),
      date: on || null, memo: value(form, 'memo'), status: item?.status ?? 'open', balance }
  }
  return <Dialog title={item ? '업무 수정' : '업무 추가'} onClose={onClose}>
    <SaveForm onClose={onClose} onSubmit={async form => {
      const task = build(form)
      await run({ type: 'saveTask', value: task })
      if (task.date) selectDate(task.date)
      onClose()
    }}>
      <Field label="업무 제목"><input name="title" required maxLength={80} defaultValue={item?.title}/></Field>
      <label className="check-field"><input type="checkbox" checked={linen} onChange={event => setLinen(event.target.checked)}/>침구</label>
      {!linen && (item?.balance || item?.plan || item?.result) && <p className="muted">체크를 해제하면 기존 침구 기록이 보관되고 달력의 침구 계산에서 빠집니다.</p>}
      <Field label="업무 날짜"><input name="date" type="date" required={linen} defaultValue={date} min="2000-01-01" max="2099-12-31"/></Field>
      <Field label="메모"><textarea name="memo" maxLength={1000} rows={3} defaultValue={item?.memo} placeholder="필요할 때만 입력"/></Field>
      {showLinenFields && <div className="subform">
        <Field label="업무 후 깨끗한 여분 (세트)"><input name="balanceQuantity" type="number" inputMode="numeric"
          min={0} max={999} step={1} required={!!item?.balance} defaultValue={item?.balance?.quantity}/></Field>
        <p className="muted">청소 전에 20세트가 있었고 5세트를 썼다면, 남은 15세트를 입력하세요.</p>
      </div>}
      {item && !item.balance && !item.result && item.status !== 'cancelled' && <Button variant="danger" size="sm" onClick={async () => {
        if (!window.confirm('이 업무를 취소할까요? 기록한 지출은 유지됩니다.')) return
        try { await run({ type: 'saveTask', value: { ...item, status: 'cancelled' } }); onClose() }
        catch { /* The application shows the save error. */ }
      }}>업무 취소</Button>}
    </SaveForm>
  </Dialog>
}

function ReservationActionsEditor({ editor, data, now, run, onClose, edit }: EditorProps & {
  editor: Extract<Editor, { kind: 'reservationActions' }>
}) {
  const [origin] = useState(() => document.activeElement)
  const restoreFocus = useRef(true)
  const [saving, setSaving] = useState(false)
  const [editingCleaningTime, setEditingCleaningTime] = useState(false)
  const [error, setError] = useState('')
  const reservation = data.reservations.find(row => row.id === editor.reservationId && row.state === 'booked' &&
    row.start <= editor.day && row.end >= editor.day)
  function next(value: Editor) {
    restoreFocus.current = false
    edit(value)
  }
  function focusOrigin(event: Event) {
    if (restoreFocus.current && origin instanceof HTMLElement && origin.isConnected) {
      event.preventDefault()
      origin.focus({ preventScroll: true })
    }
  }
  async function save(command: Command) {
    if (saving) return
    setSaving(true)
    setError('')
    try { await run(command) }
    catch (error) { setError(error instanceof Error ? error.message : '저장하지 못했습니다.') }
    finally { setSaving(false) }
  }
  if (!reservation) return <Dialog title="예약 일정이 변경되었습니다" onClose={onClose} onCloseAutoFocus={focusOrigin}>
    <Button variant="outline" onClick={onClose}>달력으로</Button>
  </Dialog>

  const room = data.rooms.find(row => row.id === reservation.roomId)
  const roomName = room?.name ?? '객실'
  const { state, time } = stayDayLabel(data, reservation, editor.day)
  const cleaning = reservationCleaning(data, now)
  const departure = state === '입실' ? cleaning.warnings.get(reservation.id) : undefined
  const description = [dayLabel(editor.day), state, state === '숙박' && time ? '청소 ' + time : time].filter(Boolean).join(' · ')

  return <Dialog title={roomName + ' 예약'} description={description} onClose={onClose} onCloseAutoFocus={focusOrigin}>
    {departure && <p className="inline-info warning">{cleaningWarning(departure, now)}</p>}
    <div className="actions reservation-popup">
      <ReservationCompletion stage={state} roomName={roomName} reservation={reservation} disabled={saving} run={save}
        cleaned={!!cleaning.checkouts.get(reservation.id)} guided={guideCompleted(data, reservation)}/>
      {state === '숙박' && !editingCleaningTime && <Button variant="outline" onClick={() => setEditingCleaningTime(true)}>
        {time ? '청소 시간 수정' : <><Plus size={16}/> 청소 추가</>}
      </Button>}
    </div>
    {state === '숙박' && editingCleaningTime && <SaveForm onClose={() => setEditingCleaningTime(false)} onSubmit={async fields => {
      await run({ type: 'setStayCleaningTime', reservationId: reservation.id, day: editor.day, time: value(fields, 'cleaningTime') })
      setEditingCleaningTime(false)
    }}>
      <TimeField label="청소 시간" name="cleaningTime" required initial={time} autoFocus/>
    </SaveForm>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions">
      <Button variant="outline" disabled={saving} onClick={() => next({ kind: 'bookingTimes', reservation })}>시간 수정</Button>
      <Button variant="outline" disabled={saving} onClick={() => next({ kind: 'settlement', reservation })}>예약 정산</Button>
    </div>
  </Dialog>
}

function ExpensesEditor({ editor, data, run, onClose, edit }: EditorProps & { editor: Extract<Editor, { kind: 'expenses' }> }) {
  const task = data.tasks.find(row => row.id === editor.task.id) ?? editor.task
  const expenses = activeExpenses(data, task.id).sort((a, b) => b.paidOn.localeCompare(a.paidOn))
  const [removeId, setRemoveId] = useState<string | null>(null)
  const [error, setError] = useState('')
  return <Dialog title="업무 지출" description={task.title} onClose={onClose}>
    <div className="expense-overview"><strong>지출 {expenses.length}건</strong><strong>{money(sumExpenses(expenses))}</strong></div>
    {expenses.map(expense => <div className="expense-row" key={expense.id}>
      <div><strong>{expense.description}</strong><p className="muted">{dayLabel(expense.paidOn)} · {money(expense.amount)}</p></div>
      <div className="actions">
        <Button size="sm" variant="outline" onClick={() => edit({ kind: 'expense', task, expense })}>수정</Button>
        <Button size="sm" variant="ghost" aria-label={expense.description + ' 제거'} onClick={() => setRemoveId(expense.id)}><Trash2 size={15}/></Button>
      </div>
      {removeId === expense.id && <div className="confirm-row"><span>이 지출을 제거할까요?</span>
        <Button size="sm" variant="outline" onClick={() => setRemoveId(null)}>취소</Button>
        <Button size="sm" variant="danger" onClick={async () => {
          try { await run({ type: 'removeExpense', id: expense.id }); setRemoveId(null) }
          catch (error) { setError(error instanceof Error ? error.message : '저장하지 못했습니다.') }
        }}>제거</Button></div>}
    </div>)}
    {!expenses.length && <p className="empty">기록한 지출이 없습니다.</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <div className="form-actions"><Button onClick={() => edit({ kind: 'expense', task })}><Plus size={16}/> 지출 추가</Button></div>
  </Dialog>
}

function SettlementEditor({ editor, data, now, run, onClose }: EditorProps & { editor: Extract<Editor, { kind: 'settlement' }> }) {
  const booking = editor.reservation
  const existing = data.settlements.find(settlement => settlement.reservationId === booking.id)
  const [status, setStatus] = useState(existing?.received ? 'received' : existing?.expected ? 'expected' : 'none')
  const payment = status === 'received' ? existing?.received : existing?.expected
  const room = data.rooms.find(row => row.id === booking.roomId)
  return <Dialog title="예약 정산" description={room?.name + ' · ' + dayLabel(booking.start) + ' 입실 – ' + dayLabel(booking.end) + ' 퇴실'} onClose={onClose}>
    <SaveForm onClose={onClose} onSubmit={async form => {
      const paid = status === 'none' ? null : { date: value(form, 'paymentDate'), amount: numeric(form, 'paymentAmount') }
      await run({ type: 'saveSettlement', value: { reservationId: booking.id,
        revenue: value(form, 'revenue') === '' ? null : numeric(form, 'revenue'), fee: numeric(form, 'fee'), refund: numeric(form, 'refund'),
        expected: status === 'expected' ? paid : status === 'received' ? existing?.expected ?? null : null,
        received: status === 'received' ? paid : null } })
      onClose()
    }}>
      <MoneyInput name="revenue" label="숙박 매출 (원)" initial={existing?.revenue}/>
      <div className="field-grid"><MoneyInput name="fee" label="플랫폼 수수료 (원)" initial={existing?.fee}/>
        <MoneyInput name="refund" label="환불액 (원)" initial={existing?.refund}/></div>
      <Field label="입금 상태"><select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="none">미기록</option><option value="expected">입금 예정</option><option value="received">입금 확인</option>
      </select></Field>
      {status !== 'none' && <div className="field-grid" key={status}>
        <Field label={status === 'received' ? '실제 입금일' : '입금 예정일'}><input type="date" name="paymentDate" required defaultValue={payment?.date ?? dayOf(now)}/></Field>
        <MoneyInput name="paymentAmount" label="입금액 (원)" initial={payment?.amount ?? existing?.expected?.amount} required/>
      </div>}
    </SaveForm>
  </Dialog>
}

export function EditorDialog(props: EditorProps) {
  const { editor, data, now, run, onClose, edit } = props
  if (editor.kind === 'task') return <TaskEditor {...props} editor={editor}/>
  if (editor.kind === 'reservationActions') return <ReservationActionsEditor {...props} editor={editor}/>
  if (editor.kind === 'expenses') return <ExpensesEditor {...props} editor={editor}/>
  if (editor.kind === 'settlement') return <SettlementEditor {...props} editor={editor}/>
  if (editor.kind === 'bookingTimes') {
    const booking = editor.reservation
    return <Dialog title="예약 시간 수정" onClose={onClose}>
      <SaveForm onClose={onClose} onSubmit={async fields => {
        await run({ type: 'setReservationTimes', id: booking.id, arrival: value(fields, 'arrival') || undefined, departure: value(fields, 'departure') || undefined })
        onClose()
      }}>
        <TimeField label="입실 시간" name="arrival" initial={booking.arrivalOverride ?? booking.arrival ?? data.settings.checkIn}/>
        <TimeField label="퇴실 시간" name="departure" initial={booking.departureOverride ?? booking.departure ?? data.settings.checkOut}/>
      </SaveForm>
    </Dialog>
  }
  if (editor.kind === 'expense') {
    const { task, expense } = editor
    const back = () => edit({ kind: 'expenses', task })
    return <Dialog title={expense ? '지출 수정' : '지출 추가'} description={task.title} onClose={back}>
      <SaveForm onClose={back} backLabel="목록으로" onSubmit={async fields => {
        await run({ type: 'saveExpense', value: { id: expense?.id ?? id(), taskId: task.id, paidOn: value(fields, 'paidOn'),
          amount: numeric(fields, 'amount'), description: value(fields, 'description') } })
        back()
      }}>
        <Field label="지출 내역"><input name="description" required maxLength={100} defaultValue={expense?.description}/></Field>
        <MoneyInput name="amount" label="지출 금액 (원)" initial={expense?.amount} minimum={1} required/>
        <Field label="실제 지출일"><input type="date" name="paidOn" required defaultValue={expense?.paidOn ?? task.date ?? dayOf(now)}/></Field>
      </SaveForm>
    </Dialog>
  }
  return null
}
