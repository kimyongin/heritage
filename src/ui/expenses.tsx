import { useState } from 'react'
import { Plus } from 'lucide-react'
import { dayLabel, money, monthOf } from '../domain/dates'
import { expenseCategories, monthlyExpenses, sumExpenses } from '../domain/finance'
import type { Workspace } from '../domain/types'
import type { Editor } from './contracts'
import { Button, Card, Field } from './primitives'

export function ExpensesPage({ data, now, edit }: {
  data: Workspace; now: string; edit: (editor: Editor) => void
}) {
  const [month, setMonth] = useState(monthOf(now))
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const expenses = monthlyExpenses(data, month)
  const term = query.trim().toLocaleLowerCase('ko-KR')
  const visible = expenses.filter(row => (!category || (row.category ?? 'other') === category) &&
    (!term || (row.description + ' ' + (row.memo ?? '')).toLocaleLowerCase('ko-KR').includes(term)))

  function openExpense(expense?: (typeof expenses)[number]) {
    edit({ kind: 'expense', expense, onSaved: paidOn => {
      setMonth(monthOf(paidOn))
      setCategory('')
      setQuery('')
    } })
  }

  return <section className="expenses-page" aria-label="지출 관리">
    <Card className="expenses-summary">
      <div><p className="muted">월 지출 합계</p><strong>{money(sumExpenses(expenses))}</strong></div>
      <Field label="조회 월"><input type="month" value={month} onChange={event => {
        if (event.target.value) setMonth(event.target.value)
      }}/></Field>
      <Button onClick={() => openExpense()}><Plus size={17} aria-hidden="true"/> 지출 추가</Button>
    </Card>
    <Card className="expenses-list">
      <div className="expenses-filters">
        <Field label="내역 검색"><input type="search" value={query} onChange={event => setQuery(event.target.value)}
          placeholder="내역 또는 메모"/></Field>
        <Field label="분류"><select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">전체 분류</option>
          {Object.entries(expenseCategories).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select></Field>
      </div>
      {visible.length > 0 ? <ul className="expense-ledger" aria-label="지출 내역">
        {visible.map(expense => {
          const reservation = data.reservations.find(row => row.id === expense.reservationId)
          const room = data.rooms.find(room => room.id === (reservation?.roomId ?? expense.roomId))
          return <li key={expense.id}>
            <button type="button" className="expense-ledger-row" aria-haspopup="dialog" onClick={() => openExpense(expense)}>
              <time dateTime={expense.paidOn}>{dayLabel(expense.paidOn)}</time>
              <span className="expense-ledger-detail"><strong>{expense.description}</strong>
                {expense.sample && <span className="expense-sample-label">샘플</span>}
                {room && <small>{room.name}{reservation && ' · ' + dayLabel(reservation.start) + ' 입실'}</small>}
              </span>
              <span className="expense-ledger-category">{expenseCategories[expense.category ?? 'other']}</span>
              <strong className="expense-ledger-amount">{money(expense.amount)}</strong>
            </button>
          </li>
        })}
      </ul> : <p className="empty">{expenses.length ? '검색 조건에 맞는 지출이 없습니다.' : '이달에 기록한 지출이 없습니다.'}</p>}
    </Card>
  </section>
}
