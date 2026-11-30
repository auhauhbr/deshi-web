import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useModalidadesCatalogo } from '../hooks/useModalidadesCatalogo.js'
import { resumeApiLoadingScreen } from '../services/apiLoadingState.js'
import ProfessionalHomePage from '../pages/ProfessionalHome/ProfessionalHome.jsx'
import './ProfessionalHomeEntry.css'

function ProfessionalHomeEntry() {
  const location = useLocation()
  const navigate = useNavigate()
  const videoRef = useRef(null)
  const [isLoginRevealVisible, setIsLoginRevealVisible] = useState(() => (
    Boolean(location.state?.playLoginReveal)
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ))
  const { loading, error, modalidades, retry } = useModalidadesCatalogo()

  function finishLoginReveal() {
    setIsLoginRevealVisible(false)
    resumeApiLoadingScreen()
  }

  useEffect(() => {
    if (location.state?.playLoginReveal && !isLoginRevealVisible) resumeApiLoadingScreen()
  }, [isLoginRevealVisible, location.state])

  useEffect(() => {
    if (!location.state?.playLoginReveal) return
    navigate('/home', { replace: true, state: { profile: location.state.profile } })
  }, [location.state, navigate])

  useEffect(() => {
    if (!isLoginRevealVisible) return undefined

    function skipOnEscape(event) {
      if (event.key === 'Escape') finishLoginReveal()
    }

    window.addEventListener('keydown', skipOnEscape)
    videoRef.current?.play()?.catch(finishLoginReveal)
    const fallback = window.setTimeout(finishLoginReveal, 6000)
    return () => {
      window.removeEventListener('keydown', skipOnEscape)
      window.clearTimeout(fallback)
    }
  }, [isLoginRevealVisible])

  if (!isLoginRevealVisible && !loading && !error && modalidades.length === 0) return <Navigate to="/modalidades" replace state={{ firstAccess: true }} />

  let pageContent
  if (loading) pageContent = <main className="professional-entry" role="status"><span className="professional-entry__spinner" aria-hidden="true" />Preparando sua área profissional…</main>
  else if (error) pageContent = <main className="professional-entry"><section className="professional-entry__panel"><h1>Não foi possível abrir seu painel</h1><p role="alert">{error}</p><button type="button" onClick={retry}>Tentar novamente</button></section></main>
  else if (modalidades.length > 0) pageContent = <ProfessionalHomePage />
  return <>
    {pageContent}
    {isLoginRevealVisible && (
      <div className="login-transition-overlay" role="status" aria-label="Animação de entrada do Deshi">
        <div className="login-transition-crop">
          <video
            ref={videoRef}
            className="login-transition-video"
            src="/login-transition.mp4"
            autoPlay
            muted
            playsInline
            preload="auto"
            onEnded={finishLoginReveal}
            onError={finishLoginReveal}
          />
        </div>
      </div>
    )}
  </>
}

export default ProfessionalHomeEntry
