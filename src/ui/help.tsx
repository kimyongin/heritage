import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { GuidePage } from './guide'
import { HostGuide } from './host-guide'
import { PropertyManualPage } from './property-manual'

export function HelpPage() {
  const { search } = useLocation()
  const language = new URLSearchParams(search).get('lang')
  const guestSearch = language ? '?' + new URLSearchParams({ lang: language }) : ''
  return <div className="help-page">
    <nav className="help-nav" aria-label="설명 종류">
      <NavLink to="/guide" end>호스트</NavLink>
      <NavLink to={{ pathname: "/guide/manual", search: guestSearch }} end>게스트1</NavLink>
      <NavLink to={{ pathname: "/guide/simple", search: guestSearch }} end>게스트2</NavLink>
      <NavLink to="/guide/developer">개발자</NavLink>
    </nav>
    <Routes>
      <Route path="/guide" element={<HostGuide/>}/>
      <Route path="/guide/manual" element={<PropertyManualPage/>}/>
      <Route path="/guide/simple" element={<PropertyManualPage simple/>}/>
      <Route path="/guide/developer" element={<GuidePage/>}/>
      <Route path="*" element={<Navigate to="/guide" replace/>}/>
    </Routes>
  </div>
}
