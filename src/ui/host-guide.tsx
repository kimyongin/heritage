import { Link } from 'react-router-dom'
import { BedDouble, Mail, Sparkles, TriangleAlert } from 'lucide-react'
import calendarBefore from '../assets/host-guide/calendar-before.jpg'
import calendarAfter from '../assets/host-guide/calendar-after.jpg'
import cleaning from '../assets/host-guide/cleaning.jpg'
import linen from '../assets/host-guide/linen.jpg'
import timeline from '../assets/host-guide/timeline.jpg'

export function HostGuide() {
  return <section className="host-guide" aria-labelledby="host-guide-title">
    <div className="host-guide-heading">
      <div>
        <h2 id="host-guide-title">달력에서 숙소 운영하기</h2>
        <p className="muted">예시 화면으로 오늘 할 일 확인부터 청소 완료와 침구 기록까지 따라가 보세요.</p>
      </div>
      <Link className="button button-outline" to="/">달력 열기</Link>
    </div>
    <section className="host-guide-section" aria-labelledby="host-icons-title">
      <h3 id="host-icons-title">달력 아이콘과 완료 방법</h3>
      <dl className="host-guide-icons">
        <div>
          <dt><span className="host-guide-icon stay-sample"><Mail aria-hidden="true"/></span>편지 · 입실 안내 미완료</dt>
          <dd>게스트에게 안내를 보낸 후 입실 일정이나 하루 타임라인에서 <strong>안내 완료</strong>를 체크하면 편지가 사라집니다.</dd>
        </div>
        <div>
          <dt><span className="host-guide-icon stay-sample"><Sparkles aria-hidden="true"/></span>반짝이 · 청소 미완료</dt>
          <dd>퇴실 또는 숙박 중 추가 청소에 표시됩니다. <strong>청소 완료</strong>를 선택하고 사용한 침구 수량을 저장하면 반짝이가 사라집니다.</dd>
        </div>
        <div>
          <dt><span className="host-guide-icon stay-sample"><TriangleAlert className="cleaning-warning-icon" aria-hidden="true"/></span>경고 삼각형 · 이전 퇴실 청소 필요</dt>
          <dd>같은 호실의 이전 퇴실 청소가 완료되지 않았을 때 다음 입실에 표시됩니다. 해당 입실에서 이전 퇴실의 <strong>청소 완료</strong>를 저장하면 경고가 사라집니다.</dd>
        </div>
        <div>
          <dt><span className="host-guide-icon linen-button" aria-hidden="true"><BedDouble/>20</span>침구 아이콘 · 깨끗한 여분</dt>
          <dd>아이콘을 눌러 확인한 전체 여분 수량을 저장하면 숫자가 바뀝니다. 청소 완료 때 입력한 사용량은 여분에서 차감됩니다. 주황색은 여분이 침구가 가장 많이 필요한 호실의 기준보다 적을 때 표시됩니다.</dd>
        </div>
      </dl>
    </section>
    <section className="host-guide-section host-guide-split" aria-labelledby="host-timeline-title">
      <div className="host-guide-copy">
        <h3 id="host-timeline-title">날짜를 눌러 오늘 할 일 확인</h3>
        <p>달력에서 날짜 숫자를 누르면 하루 타임라인이 열립니다. 입실, 퇴실, 청소가 시간순으로 표시됩니다.</p>
        <p>안내를 보냈다면 해당 입실 행의 <strong>안내 완료</strong>를 체크하세요. 달력에서 편지 아이콘이 사라집니다.</p>
      </div>
      <figure className="host-guide-dialog-shot">
        <img src={timeline} alt="하루 타임라인에 오전 퇴실과 오후 입실 일정, 각 일정의 완료 체크가 시간순으로 표시된 화면"/>
        <figcaption>날짜 선택 후 · 시간별 일정과 완료 항목</figcaption>
      </figure>
    </section>
    <section className="host-guide-section" aria-labelledby="host-cleaning-title">
      <div className="host-guide-split">
        <div className="host-guide-copy">
          <h3 id="host-cleaning-title">청소 완료를 저장하고 달력에서 확인</h3>
          <p>입실 경고가 있는 호실을 누른 후 <strong>청소 완료</strong>를 선택하면 이전 퇴실의 청소를 기록할 수 있습니다.</p>
          <p>사용한 침구 수량을 입력하고 저장하세요. 예시에서는 5세트를 사용해 여분이 20세트에서 15세트로 줄고, 1호실 입실의 청소 경고가 사라집니다.</p>
        </div>
        <figure className="host-guide-dialog-shot">
          <img src={cleaning} alt="1호실 예약 팝업에서 사용한 침구에 5세트를 입력하고 청소 완료를 저장하기 직전의 화면" loading="lazy"/>
          <figcaption>청소 완료 선택 후 · 사용한 침구 5세트 입력</figcaption>
        </figure>
      </div>
      <div className="host-guide-comparison">
        <figure>
          <img src={calendarBefore} alt="청소 완료 저장 전, 1호실 입실에 경고 아이콘이 보이고 13일의 침구 여분이 20세트인 달력" loading="lazy"/>
          <figcaption>저장 전 · 1호실 입실 경고, 침구 여분 20세트</figcaption>
        </figure>
        <figure>
          <img src={calendarAfter} alt="청소 완료 저장 후, 1호실 입실의 경고가 사라지고 13일의 침구 여분이 15세트인 달력" loading="lazy"/>
          <figcaption>저장 후 · 1호실 입실 경고 해제, 침구 여분 15세트</figcaption>
        </figure>
      </div>
    </section>
    <section className="host-guide-section host-guide-split" aria-labelledby="host-linen-title">
      <div className="host-guide-copy">
        <h3 id="host-linen-title">침구가 늘거나 실수량이 달라졌다면</h3>
        <p>해당 날짜의 침구 아이콘을 누르세요. 세탁이나 구입 후 지금 사용할 수 있는 깨끗한 여분의 전체 수량을 입력하고 저장합니다.</p>
      </div>
      <figure className="host-guide-dialog-shot">
        <img src={linen} alt="달력의 침구 아이콘을 눌러 깨끗한 여분 수량을 입력하는 화면" loading="lazy"/>
        <figcaption>침구 아이콘 선택 후 · 날짜별 여분 수정</figcaption>
      </figure>
    </section>
  </section>
}
