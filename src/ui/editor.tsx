import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ArrowRight, BedDouble, CalendarClock, Check, Clock3, Plus, ReceiptText, Trash2, TriangleAlert } from 'lucide-react'
import { at, dayLabel, dayOf, fullDayLabel, money, taskRecordTime } from '../domain/dates'
import { activeExpenses, expenseCategories, sumExpenses } from '../domain/finance'
import { reservationCleaning } from '../domain/cleaning'
import { bookingTimes, dayLinen, forecast } from '../domain/linen'
import { dayTimeline } from '../domain/timeline'
import type { Day, ExpenseCategory, Moments, Task, Workspace } from '../domain/types'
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

function SaveForm({ onSubmit, onClose, children, backLabel = '취소', submitLabel = '저장' }: {
  onSubmit: (values: FormData) => Promise<void>; onClose: () => void; children: ReactNode; backLabel?: string; submitLabel?: string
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
      <Button type="submit" disabled={saving}>{saving ? '저장 중' : submitLabel}</Button></div>
  </form>
}

type CleaningCommand = Extract<Command, { type: 'setCheckoutCleaning' | 'setStayCleaningCompleted' }>

function needsCleaningLinen(command: Command): command is CleaningCommand {
  return (command.type === 'setCheckoutCleaning' || command.type === 'setStayCleaningCompleted') && command.completed
}

function CleaningLinenForm({ day, command, run, onClose }: {
  day: Day; command: CleaningCommand; run: EditorProps['run']; onClose: () => void
}) {
  return <div className="cleaning-linen-form">
    <SaveForm onClose={onClose} submitLabel="청소 완료 저장" onSubmit={async fields => {
      await run({ ...command, linenUse: { day, quantity: numeric(fields, 'cleaningLinen') } })
      onClose()
    }}>
      <Field label="사용한 침구 (세트)">
        <input name="cleaningLinen" type="number" inputMode="numeric" min={0} max={999} step={1} required autoFocus/>
      </Field>
      <p className="muted">{dayLabel(day)} 여유분에서 차감합니다. 사용하지 않았다면 0을 입력하세요.</p>
    </SaveForm>
  </div>
}

const MoneyInput = ({ name, label, initial, minimum = 0, required = false }: {
  name: string; label: string; initial?: number | null; minimum?: number; required?: boolean
}) => <Field label={label}><input name={name} type="number" inputMode="numeric" defaultValue={initial ?? ''} min={minimum} max={1000000000} step={1} required={required}/></Field>

function TaskEditor(props: EditorProps & { editor: Extract<Editor, { kind: 'task' }> }) {
  const { editor, run, onClose, selectDate, now, edit, data } = props
  const item = editor.task
  const expenses = activeExpenses(data, item.id)
  function build(form: FormData): Task {
    const on = value(form, 'date')
    const workTime = on ? taskRecordTime(on, now) : null
    const balanceTime = workTime?.length === 10 ? at(workTime, '23:59') : workTime
    const balance = item.balance && on !== item.date ? { ...item.balance, at: balanceTime ?? '' } : item.balance
    const status = item.status === 'cancelled' ? 'cancelled' : form.has('completed') ? 'done' : 'open'
    return { ...item, title: value(form, 'title'), date: on || null, memo: value(form, 'memo'), status, balance }
  }
  return <Dialog title="업무 수정" onClose={onClose}>
    <SaveForm onClose={onClose} onSubmit={async form => {
      const task = build(form)
      await run({ type: 'saveTask', value: task })
      if (task.date) selectDate(task.date)
      onClose()
    }}>
      <Field label="업무 제목"><input name="title" required maxLength={80} defaultValue={item.title}/></Field>
      <Field label="업무 날짜"><input name="date" type="date" required={item.linen} defaultValue={item.date ?? ''} min="2000-01-01" max="2099-12-31"/></Field>
      <Field label="메모"><textarea name="memo" maxLength={1000} rows={3} defaultValue={item.memo} placeholder="필요할 때만 입력"/></Field>
      {item.status !== 'cancelled' && <label className="check-field"><input type="checkbox" name="completed"
        defaultChecked={item.status === 'done'}/>완료</label>}
      {item.balance && <p className="muted">기존 업무에서 확인한 여분 {item.balance.quantity}세트</p>}
      <Button size="sm" variant="outline" onClick={() => edit({ kind: 'expenses', task: item })}>
        {expenses.length ? '지출 ' + expenses.length + '건 · ' + money(sumExpenses(expenses)) : '지출 기록'}
      </Button>
      {!item.balance && !item.result && item.status !== 'cancelled' && <Button variant="danger" size="sm" onClick={async () => {
        if (!window.confirm('이 업무를 취소할까요? 기록한 지출은 유지됩니다.')) return
        try { await run({ type: 'saveTask', value: { ...item, status: 'cancelled' } }); onClose() }
        catch { /* The application shows the save error. */ }
      }}>업무 취소</Button>}
    </SaveForm>
  </Dialog>
}

function DayTimelineEditor({ editor, data, now, run, onClose }: EditorProps & {
  editor: Extract<Editor, { kind: 'dayTimeline' }>
}) {
  const [origin] = useState(() => document.activeElement)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<{ entryId: string; message: string }>()
  const [linenEntry, setLinenEntry] = useState<{ entryId: string; command: CleaningCommand }>()
  const entries = dayTimeline(data, editor.day, now)
  async function complete(entryId: string, command: Command) {
    if (pending || linenEntry) return
    if (needsCleaningLinen(command)) {
      setLinenEntry({ entryId, command })
      return
    }
    setPending(true)
    setError(undefined)
    try { await run(command) }
    catch (error) { setError({ entryId, message: error instanceof Error ? error.message : '저장하지 못했습니다.' }) }
    finally { setPending(false) }
  }
  return <Dialog title="하루 타임라인" description={fullDayLabel(editor.day)} icon={CalendarClock} onClose={onClose}
    onCloseAutoFocus={event => {
      if (origin instanceof HTMLElement && origin.isConnected) {
        event.preventDefault()
        origin.focus({ preventScroll: true })
      }
    }}>
    {entries.length ? <ol className="day-timeline">
      {entries.map(({ action, warning, ...entry }) => <li className="timeline-entry" key={entry.id}>
        {entry.time ? <time dateTime={at(editor.day, entry.time)}>{entry.time}</time> :
          <span className="timeline-unscheduled">시간 미정</span>}
        <div className="timeline-content">
          <div className="timeline-heading"><h3>{entry.title}</h3>
            {entry.completion && <span className="timeline-complete"><Check size={13} aria-hidden="true"/>{entry.completion}</span>}
            {action && <label className="timeline-check">
              <input type="checkbox" checked={action.checked} disabled={pending || !!linenEntry}
                aria-label={(action.context ?? entry.title) + ' ' + action.label}
                onChange={event => complete(entry.id, action.command(event.target.checked))}/>
              {action.label}
            </label>}
          </div>
          {warning && <div className="timeline-warning-actions">
            <p className="timeline-warning"><TriangleAlert size={15} aria-hidden="true"/>{warning.message}</p>
            <Button variant="outline" size="sm" disabled={pending || !!linenEntry} aria-label={entry.title + ' 이전 퇴실 청소 완료'}
              onClick={() => complete(entry.id, warning.command)}>이전 퇴실 청소 완료</Button>
          </div>}
          {entry.instructions.map(instruction => <p className="timeline-instruction" key={instruction}>{instruction}</p>)}
          {linenEntry?.entryId === entry.id && <CleaningLinenForm command={linenEntry.command} day={editor.day}
            run={run} onClose={() => setLinenEntry(undefined)}/>}
          {error?.entryId === entry.id && <p className="form-error" role="alert">{error.message}</p>}
        </div>
      </li>)}
    </ol> : <p className="timeline-empty">이날 예정된 운영 업무가 없습니다.</p>}
  </Dialog>
}

function LinenBalanceEditor({ editor, data, now, run, onClose }: EditorProps & {
  editor: Extract<Editor, { kind: 'linenBalance' }>
}) {
  const [origin] = useState(() => document.activeElement)
  const current = dayLinen(data, forecast(data, now), editor.day, now)
  return <Dialog title="침구 여분 수정" icon={BedDouble} description={dayLabel(editor.day)} onClose={onClose} onCloseAutoFocus={event => {
    if (origin instanceof HTMLElement && origin.isConnected) {
      event.preventDefault()
      origin.focus({ preventScroll: true })
    }
  }}>
    <SaveForm onClose={onClose} onSubmit={async fields => {
      await run({ type: 'setLinenBalance', day: editor.day, quantity: numeric(fields, 'quantity') })
      onClose()
    }}>
      <label className="field">
        <span>깨끗한 여분</span>
        <span className="linen-quantity">
          <input name="quantity" aria-label="깨끗한 여분 (세트)" type="number" inputMode="numeric" min={0} max={999}
            step={1} defaultValue={current?.clean ?? ''} required autoFocus/>
          <span aria-hidden="true">세트</span>
        </span>
      </label>
    </SaveForm>
  </Dialog>
}

function ReservationActionsEditor({ editor, data, now, run, onClose, edit }: EditorProps & {
  editor: Extract<Editor, { kind: 'reservationActions' }>
}) {
  const [origin] = useState(() => document.activeElement)
  const restoreFocus = useRef(true)
  const editTimeButton = useRef<HTMLButtonElement>(null)
  const [saving, setSaving] = useState(false)
  const [editingTime, setEditingTime] = useState(false)
  const [error, setError] = useState('')
  const [linenCommand, setLinenCommand] = useState<CleaningCommand>()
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
  function closeTimeEditor() {
    setEditingTime(false)
    editTimeButton.current?.focus({ preventScroll: true })
  }
  async function save(command: Command) {
    if (saving || linenCommand) return
    if (needsCleaningLinen(command)) {
      setEditingTime(false)
      setLinenCommand(command)
      return
    }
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
  const { state, time, cleaningCompleted } = stayDayLabel(data, reservation, editor.day)
  const cleaning = reservationCleaning(data, now)
  const pendingCheckout = state === '입실' ? cleaning.warnings.get(reservation.id) : undefined
  const isArrival = state === '입실'
  const isCheckout = state === '퇴실'
  const checked = isArrival ? guideCompleted(data, reservation) :
    isCheckout ? !!cleaning.checkouts.get(reservation.id) : !!cleaningCompleted
  const { arrival, departure } = bookingTimes(data, reservation)
  const arrivalTime = arrival.slice(11)
  const departureTime = departure.slice(11)
  const arrivalStandardNote = arrivalTime === data.settings.checkIn ? undefined : '표준 입실 시간 ' + data.settings.checkIn
  const departureStandardNote = departureTime === data.settings.checkOut ? undefined : '표준 퇴실 시간 ' + data.settings.checkOut
  const description = dayLabel(editor.day) + ' · ' + state
  const timeLabel = isArrival ? '입실 시간' : isCheckout ? '퇴실 시간' : '청소 시간'
  const addingCleaning = state === '숙박' && !time
  const checkout = data.checkoutCleaning?.[reservation.id]
  const linenUse = isCheckout && checkout?.checkoutDay === editor.day ? checkout.linenUse :
    state === '숙박' ? data.stayCleaningLinenUse?.[reservation.id]?.[editor.day] : undefined
  const cleaningNote = [state === '숙박' && time && '예정 ' + time,
    checked && linenUse && '침구 ' + linenUse.quantity + '세트 사용'].filter(Boolean).join(' · ')
  const expenses = activeExpenses(data).filter(row => row.reservationId === reservation.id)
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn))

  return <Dialog title={roomName + ' 예약'} icon={BedDouble} description={description} onClose={onClose} onCloseAutoFocus={focusOrigin}>
    <dl className="reservation-dates" aria-label="예약 기간">
      <div><dt>입실</dt><dd><time dateTime={arrival}>{dayLabel(reservation.start)} <strong
        className={arrivalStandardNote ? 'reservation-time-exception' : undefined} title={arrivalStandardNote}>{arrivalTime}</strong></time></dd></div>
      <ArrowRight size={17} aria-hidden="true"/>
      <div><dt>퇴실</dt><dd><time dateTime={departure}>{dayLabel(reservation.end)} <strong
        className={departureStandardNote ? 'reservation-time-exception' : undefined} title={departureStandardNote}>{departureTime}</strong></time></dd></div>
    </dl>
    {pendingCheckout && <div className="reservation-alert">
      <TriangleAlert size={18} aria-hidden="true"/>
      <p>{cleaningWarning(pendingCheckout.departure, now)}</p>
      <Button variant="outline" disabled={saving || !!linenCommand} onClick={() => save({
        type: 'setCheckoutCleaning', reservationId: pendingCheckout.reservationId,
        checkoutDay: dayOf(pendingCheckout.departure), completed: true,
      })}>청소 완료</Button>
    </div>}
    <div className="reservation-popup">
      {(isArrival || isCheckout || (state === '숙박' && time)) && <ReservationCompletion
        kind={isArrival ? 'guide' : 'cleaning'} context={roomName + ' ' + state} checked={checked} disabled={saving || !!linenCommand}
        note={cleaningNote || undefined}
        onChange={completed => {
          const reservationId = reservation.id
          if (isArrival) return save({ type: 'setArrivalGuide', reservationId, arrivalDay: reservation.start, completed })
          if (isCheckout) return save({ type: 'setCheckoutCleaning', reservationId, checkoutDay: reservation.end, completed })
          return save({ type: 'setStayCleaningCompleted', reservationId, day: editor.day, completed })
        }}/>}
      <Button ref={editTimeButton} variant={addingCleaning ? 'default' : 'ghost'} className="reservation-schedule"
        aria-expanded={editingTime} disabled={saving || !!linenCommand} onClick={() => setEditingTime(open => !open)}>
        {addingCleaning ? <><Plus size={17} aria-hidden="true"/> 청소 추가</> :
          <><Clock3 size={16} aria-hidden="true"/> {timeLabel} 수정</>}
      </Button>
    </div>
    {linenCommand && <CleaningLinenForm command={linenCommand} day={editor.day} run={run} onClose={() => setLinenCommand(undefined)}/>}
    {editingTime && <SaveForm onClose={closeTimeEditor} onSubmit={async fields => {
      const updatedTime = value(fields, 'time')
      await run(isArrival || isCheckout
        ? { type: 'setReservationTimes', id: reservation.id, day: editor.day, ...(isArrival ? { arrival: updatedTime } : { departure: updatedTime }) }
        : { type: 'setStayCleaningTime', reservationId: reservation.id, day: editor.day, time: updatedTime })
      closeTimeEditor()
    }}>
      <TimeField label={timeLabel} name="time" required initial={time} autoFocus/>
    </SaveForm>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {expenses.length > 0 && <details className="reservation-expenses">
      <summary>연결된 지출 {expenses.length}건 <strong>{money(sumExpenses(expenses))}</strong></summary>
      <ul>{expenses.map(expense => <li key={expense.id}>
        <span><strong>{expense.description}</strong><small>{dayLabel(expense.paidOn)} 결제</small></span>
        <strong>{money(expense.amount)}</strong>
      </li>)}</ul>
    </details>}
    <div className="reservation-footer">
      <Button variant="outline" disabled={saving || !!linenCommand} onClick={() => next({ kind: 'settlement', reservation })}>
        <ReceiptText size={17} aria-hidden="true"/> 예약 정산
      </Button>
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

function ExpenseEditor({ editor, data, now, run, onClose, edit }: EditorProps & {
  editor: Extract<Editor, { kind: 'expense' }>
}) {
  const { task, onSaved } = editor
  const expense = editor.expense
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  const back = task ? () => edit({ kind: 'expenses', task }) : onClose
  const rooms = new Map(data.rooms.map(room => [room.id, room.name]))
  const reservations = data.reservations.filter(row => row.state === 'booked' || row.id === expense?.reservationId)
    .sort((a, b) => b.start.localeCompare(a.start))
  const initialLink = expense?.reservationId ? 'reservation:' + expense.reservationId :
    expense?.roomId ? 'room:' + expense.roomId : ''

  async function remove(id: string) {
    setRemoving(true)
    setError('')
    try { await run({ type: 'removeExpense', id }); back() }
    catch (error) { setError(error instanceof Error ? error.message : '지출을 삭제하지 못했습니다.') }
    finally { setRemoving(false) }
  }

  return <Dialog title={expense ? '지출 수정' : '지출 추가'} icon={ReceiptText} description={task?.title} onClose={back}>
    <SaveForm onClose={back} backLabel={task ? '목록으로' : '취소'} onSubmit={async fields => {
      const paidOn = value(fields, 'paidOn')
      const link = value(fields, 'association')
      await run({ type: 'saveExpense', value: { id: expense?.id ?? id(), taskId: task?.id ?? expense?.taskId, paidOn,
        amount: numeric(fields, 'amount'), description: value(fields, 'description'),
        category: value(fields, 'category') as ExpenseCategory, memo: value(fields, 'memo') || undefined,
        reservationId: link.startsWith('reservation:') ? link.slice('reservation:'.length) : undefined,
        roomId: link.startsWith('room:') ? link.slice('room:'.length) : undefined } })
      onSaved?.(paidOn)
      back()
    }}>
      <Field label="지출 내역"><input name="description" required maxLength={100} defaultValue={expense?.description}/></Field>
      <div className="field-grid">
        <MoneyInput name="amount" label="지출 금액 (원)" initial={expense?.amount} minimum={1} required/>
        <Field label="결제일"><input type="date" name="paidOn" required defaultValue={expense?.paidOn ?? task?.date ?? dayOf(now)}/></Field>
      </div>
      <Field label="분류"><select name="category" defaultValue={expense?.category ?? 'other'}>
        {Object.entries(expenseCategories).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select></Field>
      <Field label="호실 또는 예약"><select name="association" defaultValue={initialLink}>
        <option value="">연결 없음</option>
        <optgroup label="호실">
          {data.rooms.map(room => <option key={room.id} value={'room:' + room.id}>{room.name}</option>)}
        </optgroup>
        {reservations.length > 0 && <optgroup label="예약">
          {reservations.map(row => <option key={row.id} value={'reservation:' + row.id}>
            {rooms.get(row.roomId) ?? '객실'} · {row.start} ~ {row.end}
          </option>)}
        </optgroup>}
      </select></Field>
      <Field label="메모"><textarea name="memo" rows={2} maxLength={1000} defaultValue={expense?.memo}/></Field>
    </SaveForm>
    {expense && <div className="expense-delete">
      {confirmRemoval ? <>
        <p>이 지출을 삭제할까요?</p>
        <div className="actions">
          <Button variant="ghost" disabled={removing} onClick={() => setConfirmRemoval(false)}>삭제 취소</Button>
          <Button variant="danger" disabled={removing} onClick={() => remove(expense.id)}>삭제 확인</Button>
        </div>
      </> : <Button variant="ghost" onClick={() => setConfirmRemoval(true)}><Trash2 size={15} aria-hidden="true"/> 지출 삭제</Button>}
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </Dialog>
}

function SettlementEditor({ editor, data, now, run, onClose }: EditorProps & { editor: Extract<Editor, { kind: 'settlement' }> }) {
  const booking = editor.reservation
  const existing = data.settlements.find(settlement => settlement.reservationId === booking.id)
  const [status, setStatus] = useState(existing?.received ? 'received' : existing?.expected ? 'expected' : 'none')
  const payment = status === 'received' ? existing?.received : existing?.expected
  const room = data.rooms.find(row => row.id === booking.roomId)
  return <Dialog title="예약 정산" icon={ReceiptText} description={(room?.name ?? '객실') + ' · ' + dayLabel(booking.start) + ' 입실 – ' + dayLabel(booking.end) + ' 퇴실'} onClose={onClose}>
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
  const { editor } = props
  if (editor.kind === 'task') return <TaskEditor {...props} editor={editor}/>
  if (editor.kind === 'dayTimeline') return <DayTimelineEditor {...props} editor={editor}/>
  if (editor.kind === 'linenBalance') return <LinenBalanceEditor {...props} editor={editor}/>
  if (editor.kind === 'reservationActions') return <ReservationActionsEditor {...props} editor={editor}/>
  if (editor.kind === 'expenses') return <ExpensesEditor {...props} editor={editor}/>
  if (editor.kind === 'settlement') return <SettlementEditor {...props} editor={editor}/>
  if (editor.kind === 'expense') return <ExpenseEditor {...props} editor={editor}/>
  return null
}
