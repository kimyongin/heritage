import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { GuidePage } from './guide'
import { HostGuide } from './host-guide'
import { PropertyManualPage } from './property-manual'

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
