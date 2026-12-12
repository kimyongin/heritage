import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, BedDouble, CircleDollarSign, ClipboardCheck, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { dayLabel, dayOf, money, monthLabel, monthOf, moveMonth } from '../domain/dates'
import { monthlyMetrics } from '../domain/finance'
import type { Workspace } from '../domain/types'
import { Button, Card, Field } from './primitives'
import type { Editor } from './contracts'

const number = new Intl.NumberFormat('ko-KR')

function Chart({ title, values, color }: { title: string; values: { name: string; value: number }[]; color: string }) {
  return <Card className="chart-card">
    <h2>{title}</h2>
    <div className="chart" role="img" aria-label={title + '. ' + values.map(row => row.name + ' ' + number.format(row.value)).join(', ')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={values} margin={{ left: -18, right: 5, top: 6 }}>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e4e9e2"/>
          <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false}/>
          <YAxis fontSize={11} tickLine={false} axisLine={false} width={67}/>
          <Tooltip formatter={(v) => number.format(Number(v))}/>
          <Bar dataKey="value" name={title} fill={color} radius={[5, 5, 0, 0]} maxBarSize={46} isAnimationActive={false}/>
        </BarChart>
      </ResponsiveContainer>
    </div>
  </Card>
}

export function MetricsPage({ data, now, edit }: { data: Workspace; now: string; edit: (value: Editor) => void }) {
  const [month, setMonth] = useState(monthOf(dayOf(now)))
  const today = dayOf(now)
  const stats = monthlyMetrics(data, month, today)
  const upcoming = data.settlements.filter(row => !row.received && row.expected?.date.startsWith(month))
    .filter(row => data.reservations.some(r => r.id === row.reservationId && r.state === 'booked'))
  const cards = [
    { name: '예약 박수', value: stats.nights + '박', icon: BedDouble },
    { name: '가동률', value: stats.occupancy + '%', icon: ClipboardCheck },
    { name: '운영 순이익', value: money(stats.profit), icon: TrendingUp },
    { name: '실제 순입출금', value: money(stats.cash), icon: CircleDollarSign },
  ]
  const trend = [-2, -1, 0].map(offset => {
    const key = monthOf(moveMonth(month + '-01', offset))
    return { name: Number(key.slice(5)) + '월', value: monthlyMetrics(data, key, today).nights }
  })
  const late = data.tasks.filter(task => task.status === 'open' && !(task.linen && (task.balance || task.result)) &&
    task.date?.startsWith(month) && task.date < today)
  return <>
    <div className="section-head metric-period"><h2>{monthLabel(month)} 운영 현황</h2>
      <Field label="집계 월"><input type="month" value={month} onChange={e => { if (e.target.value) setMonth(e.target.value) }}/></Field></div>
    <div className="metric-grid">{cards.map(({ name, value, icon: Icon }) =>
      <Card key={name} className="metric-card"><span>{name}</span><Icon size={18}/><strong>{value}</strong></Card>)}</div>
    {stats.missing > 0 && <p className="inline-info warning">매출 미입력 예약 {stats.missing}건 · 손익은 입력된 매출을 기준으로 계산합니다.</p>}
    <div className="chart-grid">
      <Chart title="최근 3개월 예약 박수" values={trend} color="#47745e"/>
      <Chart title="운영 손익 항목" color="#47745e" values={[
        { name: '매출', value: stats.gross }, { name: '수수료', value: stats.fees }, { name: '환불', value: stats.refunds }, { name: '지출', value: stats.outflow }]}/>
      <Chart title="입출금 흐름" color="#768cbb" values={[
        { name: '실제 입금', value: stats.inflow }, { name: '입금 예정', value: stats.expected }, { name: '지출', value: stats.outflow }]}/>
      <Chart title="업무 처리" color="#ad8557" values={[
        { name: '완료', value: stats.completed }, { name: '기한 초과', value: stats.overdue }, { name: '미배정', value: stats.backlog }]}/>
    </div>
    <div className="detail-grid">
      <Card><h2>확인할 내역</h2><div className="detail-row"><span>평균 1박 매출</span> · <strong>{money(stats.adr)}</strong></div>
        {upcoming.map(row => {
          const booking = data.reservations.find(r => r.id === row.reservationId)!
          return <div className="expense-row" key={row.reservationId}>
            <span>입금 예정 · {dayLabel(row.expected!.date)} · {money(row.expected!.amount)}</span>
            <Button size="sm" variant="outline" onClick={() => edit({ kind: 'settlement', reservation: booking })}>예약 정산</Button></div>
        })}
        {late.map(task => <div className="expense-row" key={task.id}><span>{task.title} · 기한 초과</span>
          <Button size="sm" variant="ghost" asChild><Link to={'/?date=' + task.date + '&focus=detail'}>업무 보기 <ArrowUpRight size={14}/></Link></Button></div>)}
      </Card>
      <Card><h2>이번 달 지출</h2>
        {!stats.expenses.length && <p className="empty">기록한 지출이 없습니다.</p>}
        {stats.expenses.slice().sort((a, b) => b.paidOn.localeCompare(a.paidOn)).map(expense => {
          const task = data.tasks.find(row => row.id === expense.taskId)
          return <div className="expense-row" key={expense.id}>
            <div><strong>{expense.description}</strong><p className="muted">{dayLabel(expense.paidOn)} · {money(expense.amount)}</p></div>
            {task && <Button size="sm" variant="outline" onClick={() => edit({ kind: 'expenses', task })}>업무 지출</Button>}
          </div>
        })}
      </Card>
    </div>
  </>
}
