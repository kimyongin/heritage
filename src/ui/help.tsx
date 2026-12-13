import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { GuidePage } from './guide'
import { PropertyManualPage } from './property-manual'

function HostGuide() {
  return <section className="developer-guide" aria-labelledby="host-guide-title">
    <div className="guide-intro">
      <h2 id="host-guide-title">달력에서 숙소 운영하기</h2>
      <p>달력에서 예약, 청소 상태, 침구 여분을 확인하고 바로 수정할 수 있습니다.</p>
    </div>
    <ol className="host-guide-steps">
      <li><strong>날짜 누르기</strong><p>그날의 입실과 퇴실, 청소를 시간순으로 확인하고 완료를 표시합니다.</p></li>
      <li><strong>호실 일정 누르기</strong><p>입실과 퇴실 시간을 조정하거나, 숙박 중 청소를 추가합니다.</p></li>
      <li><strong>침구 아이콘 누르기</strong><p>확인한 여분 수량을 기록합니다. 청소를 완료할 때 사용한 침구도 입력할 수 있습니다.</p></li>
    </ol>
    <p><NavLink className="button button-outline" to="/">달력 열기</NavLink></p>
  </section>
}

export function HelpPage() {
  return <div className="help-page">
    <nav className="help-nav" aria-label="설명 종류">
      <NavLink to="/guide" end>호스트</NavLink>
      <NavLink to="/guide/manual">게스트</NavLink>
      <NavLink to="/guide/developer">개발자</NavLink>
    </nav>
    <Routes>
      <Route path="/guide" element={<HostGuide/>}/>
      <Route path="/guide/manual" element={<PropertyManualPage/>}/>
      <Route path="/guide/developer" element={<GuidePage/>}/>
      <Route path="*" element={<Navigate to="/guide" replace/>}/>
    </Routes>
  </div>
}
