import { useState } from 'react'
import { ArrowRight, CalendarDays, Link2, Sparkles } from 'lucide-react'
import { Card } from './primitives'

const example = [
  { id: 'room-1', date: '12월 18일', room: '1호실', checkout: '11:00', cleaning: '12:00' },
  { id: 'room-2', date: '12월 18일', room: '2호실', checkout: '11:00', cleaning: '13:00' },
]

export function GuidePage() {
  const [assignment, setAssignment] = useState<Record<string, 'host' | 'vendor'>>({
    'room-1': 'host', 'room-2': 'vendor',
  })
  const shared = example.filter(event => assignment[event.id] === 'vendor')

  return <div className="developer-guide">
    <section className="guide-intro" aria-labelledby="ical-title">
      <h2 id="ical-title">iCal로 외주 청소 일정 공유하기</h2>
      <p><strong>iCal(iCalendar)</strong>은 서로 다른 캘린더가 일정 데이터를 주고받는 표준입니다.
        호텔과 예약 플랫폼은 예약 일정을 공유하고, 호스트와 청소업체는 그 일정을 바탕으로 작업을 조율할 수 있습니다.</p>
      <div className="guide-problem">
        <h3>예약 전체를 공유하면 생기는 문제</h3>
        <p>호스트가 에어비앤비 iCal을 업체에 그대로 전달하면 직접 청소할 예약까지 업체 캘린더에 보입니다.
          어느 호실을 업체가 맡을지 예약이 바뀔 때마다 메시지로 알려야 합니다.</p>
      </div>
    </section>

    <section aria-labelledby="flow-title">
      <div className="guide-section-title">
        <h2 id="flow-title">예약에서 업체 일정까지</h2>
        <p>아래 예시에서 청소 방식을 바꿔 업체에 공유되는 일정을 확인해 보세요.</p>
      </div>
      <div className="guide-flow">
        <Card className="guide-stage">
          <div className="guide-stage-heading"><CalendarDays size={19} aria-hidden="true"/><h3>에어비앤비 예약 iCal</h3></div>
          <ul className="guide-events">
            {example.map(event => <li key={event.id}>
              <span><strong>{event.room}</strong><small>{event.date}</small></span>
              <span className="guide-event-time">퇴실 {event.checkout}</span>
            </li>)}
          </ul>
        </Card>
        <ArrowRight className="guide-flow-arrow" size={20} aria-hidden="true"/>
        <Card className="guide-stage">
          <div className="guide-stage-heading"><Sparkles size={19} aria-hidden="true"/><h3>혜리티지에서 청소 배정</h3></div>
          <ul className="guide-events">
            {example.map(event => <li key={event.id}>
              <span><strong>{event.room}</strong><small>청소 {event.cleaning}</small></span>
              <select aria-label={event.room + ' 청소 방식'} value={assignment[event.id]} onChange={change => {
                const value = change.target.value === 'vendor' ? 'vendor' : 'host'
                setAssignment(current => ({ ...current, [event.id]: value }))
              }}>
                <option value="host">직접 청소</option>
                <option value="vendor">외주 청소</option>
              </select>
            </li>)}
          </ul>
        </Card>
        <ArrowRight className="guide-flow-arrow" size={20} aria-hidden="true"/>
        <Card className="guide-stage guide-output">
          <div className="guide-stage-heading"><Link2 size={19} aria-hidden="true"/><h3>청소업체용 iCal</h3></div>
          <div aria-live="polite">
            <p className="guide-output-count">공유할 외주 청소 {shared.length}건</p>
            {shared.length > 0 ? <ul className="guide-events">
              {shared.map(event => <li key={event.id}>
                <span><strong>{event.room} 청소</strong><small>{event.date}</small></span>
                <time className="guide-event-time" dateTime={event.cleaning}>{event.cleaning}</time>
              </li>)}
            </ul> : <p className="guide-empty">공유할 일정이 없습니다.</p>}
          </div>
        </Card>
      </div>
    </section>

    <section aria-labelledby="backlog-title">
      <div className="guide-section-title">
        <h2 id="backlog-title">실사용 전 개발 백로그</h2>
      </div>
      <div className="guide-readiness">
        <Card>
          <h3>현재 데모</h3>
          <dl className="guide-backlog-list">
            <div>
              <dt>화면 배포</dt>
              <dd>React 화면을 GitHub Pages에서 제공합니다.</dd>
            </div>
            <div>
              <dt>데이터 저장</dt>
              <dd>로그인 없이 열 수 있으며, 예약·침구·지출 변경은 현재 브라우저의 저장소에만 남습니다.</dd>
            </div>
            <div>
              <dt>예약과 청소 예시</dt>
              <dd>설정에서 호실별 .ics 파일을 수동으로 가져옵니다. 위 청소 배정은 공유 흐름을 보여주는 예시입니다.</dd>
            </div>
          </dl>
        </Card>
        <Card>
          <h3>실사용을 위한 작업 순서</h3>
          <ol className="guide-backlog-list">
            <li><strong>Supabase 데이터베이스 연결</strong><p>호실·예약·청소 배정·침구·지출을 저장할 테이블을 만들고, 브라우저 저장을 서버 저장으로 연결합니다.</p></li>
            <li><strong>Google 로그인과 접근 권한</strong><p>Supabase Auth를 연결하고, 승인된 호스트만 해당 숙소 데이터에 접근하도록 RLS 정책을 설정합니다.</p></li>
            <li><strong>에어비앤비 iCal 자동 동기화</strong><p>호실별 피드 URL을 서버에 저장하고 정기적으로 읽어 예약 추가·변경·취소를 반영합니다. 마지막 성공 시각과 실패 상태를 보여줍니다.</p></li>
            <li>
              <strong>청소 배정과 업체용 iCal</strong>
              <p>직접·외주 배정을 저장하고, 해당 업체의 외주 청소만 내보냅니다.</p>
              <p><b>.ics 파일</b>은 변경할 때마다 새로 전달합니다. <b>업체별 구독 URL</b>은 한 번 등록하면 업체 캘린더의 갱신 주기에 따라 반영됩니다. 구독 링크는 폐기하고 재발급할 수 있게 합니다.</p>
            </li>
            <li><strong>운영 환경 검증</strong><p>실제 호실의 예약 피드로 로그인 복귀, 예약 변경, 업체 캘린더 반영까지 확인합니다.</p></li>
          </ol>
        </Card>
      </div>
    </section>
  </div>
}
