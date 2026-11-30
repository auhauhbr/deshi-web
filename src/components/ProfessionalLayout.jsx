import { useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import AppHeader from './AppHeader.jsx'
import AppBottomNav from './AppBottomNav.jsx'
import './ProfessionalLayout.css'

export default function ProfessionalLayout({ children }) {
  const { pathname } = useLocation()
  const layout = useRef(null)

  useLayoutEffect(() => {
    layout.current?.removeAttribute('data-editing-text')
  }, [pathname])

  function handleFieldFocus(event) {
    const field = event.type === 'blur' ? event.relatedTarget : event.target
    const isEditable = field instanceof HTMLElement
      && field.matches('input:not([type="checkbox"], [type="radio"]), textarea')
      && field.closest('.training-program-page, .configure-activity-page, .new-activity-page, .activities-page-shell')
    event.currentTarget.toggleAttribute('data-editing-text', Boolean(isEditable))
  }

  return (
    <div ref={layout} className="professional-layout" onFocus={handleFieldFocus} onBlur={handleFieldFocus}>
      <AppHeader key={pathname} className="professional-header" fallbackLabel="Profissional" editProfileTo="/perfil#profile-modalities-title" />
      <div className="professional-layout__content">{children ?? <Outlet />}</div>
      <AppBottomNav />
    </div>
  )
}
