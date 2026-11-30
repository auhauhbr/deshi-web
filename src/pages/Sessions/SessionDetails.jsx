import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getApiErrorMessage, getStoredUser } from '../../services/authService.js'
import AppBottomNav from '../../components/AppBottomNav.jsx'
import StudentButton from '../../components/StudentButton.jsx'
import HelpfulRating from '../../components/kokonutui/helpful-rating.jsx'
import StudentHeader from '../../components/StudentHeader.jsx'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import ExecutionUnits from './ExecutionUnits.jsx'
import { executionSummary, executionUnits, recordedExecution } from './sessionExecution.js'
import SessionActionSlider from './SessionActionSlider.jsx'
import {
  finishSession,
  getStudentPrograms,
  getSessionState,
  getStudentSessions,
  interruptSession,
  pauseSession,
  resumeSession,
  startSession,
} from '../../services/sessionService.js'
import './StartSession.css'
import './SessionDetails.css'

function WorkoutRating({ sessionId, onSkip }) {
  const sectionRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    section.focus({ preventScroll: true })
    section.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [])

  function saveRating(rating) {
    const userId = getStoredUser()?.id
    if (!userId) throw new Error('Sessão do aluno indisponível.')
    const key = `deshi.workout-rating:${encodeURIComponent(userId)}:${encodeURIComponent(sessionId)}`
    localStorage.setItem(key, JSON.stringify(rating))
  }

  return <section ref={sectionRef} className="workout-rating" aria-label="Avaliação do treino" tabIndex={-1}>
    <HelpfulRating className="workout-rating__panel" onSubmit={saveRating} onSkip={onSkip} />
  </section>
}

function formatSessionClock(milliseconds = 0) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const clock = [minutes, seconds].map((value) => String(value).padStart(2, '0'))
  return hours ? [String(hours).padStart(2, '0'), ...clock].join(':') : clock.join(':')
}

function formatSessionDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function getDurationFromStart(value, now) {
  if (!value) return 0
  const startedAt = new Date(value).getTime()
  return Number.isNaN(startedAt) ? 0 : Math.max(0, now - startedAt)
}

function playSessionCelebration() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    const context = new AudioContextClass()
    ;[523.25, 659.25, 783.99].forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const start = context.currentTime + index * .11
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(.0001, start)
      gain.gain.exponentialRampToValueAtTime(.13, start + .025)
      gain.gain.exponentialRampToValueAtTime(.0001, start + .36)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + .38)
      oscillator.onended = () => { if (index === 2) context.close() }
    })
  } catch { /* The visual confirmation remains if audio is unavailable. */ }
}

function getActivityTimeSummary(activity, session, now) {
  const tracking = activity.timeTracking || {}
  const active = (tracking.activeTimeMs || 0)
    + (activity.status === 'IN_PROGRESS' && session.status === 'IN_PROGRESS' ? getDurationFromStart(tracking.activeStartedAt, now) : 0)
  const pause = (tracking.pauseTimeMs || 0)
    + (activity.status === 'PAUSED' && session.status === 'IN_PROGRESS' ? getDurationFromStart(tracking.pauseStartedAt, now) : 0)
  const rest = (tracking.restTimeMs || 0)
    + (activity.status === 'RESTING' && session.status === 'IN_PROGRESS' ? getDurationFromStart(tracking.restStartedAt, now) : 0)
  return active || pause || rest || tracking.activeStartedAt || tracking.pauseStartedAt || tracking.restStartedAt
    ? `Ativo ${formatSessionClock(active)} · pausa ${formatSessionClock(pause)} · descanso ${formatSessionClock(rest)}`
    : ''
}

export default function SessionDetailsPage() {
  const { sessionId, programId } = useParams()
  return <SessionDetails key={sessionId ?? 'preview:' + programId} sessionId={sessionId} programId={programId} />
}

function SessionDetails({ sessionId, programId }) {
  const isProgramPreview = Boolean(programId)
  const { state } = useLocation()
  const navigate = useNavigate()
  const previewProgram = state?.program
  const [session, setSession] = useState(isProgramPreview ? null : (state?.session?.id === sessionId ? state.session : null))
  const [programName, setProgramName] = useState(state?.programName || '')
  const [professionalName, setProfessionalName] = useState(state?.session?.professionalName || '')
  const [isLoading, setIsLoading] = useState(isProgramPreview ? !state?.program : !session)
  const [message, setMessage] = useState('')
  const [timeActionMessage, setTimeActionMessage] = useState('')
  const [requiresSync, setRequiresSync] = useState(!isProgramPreview)
  const sessionActionPending = useRef(false)
  const [isUpdatingSession, setIsUpdatingSession] = useState(false)
  const previewStartPending = useRef(false)
  const [previewUncertain, setPreviewUncertain] = useState(false)
  const [showFinishConfirm, setShowFinishConfirm] = useState(false)
  const [justFinished, setJustFinished] = useState(false)
  const [ratingSessionId, setRatingSessionId] = useState(null)
  const sessionHeadingRef = useRef(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let isCurrent = true

    async function loadSession() {
      try {
        if (isProgramPreview) {
          const programs = await getStudentPrograms()
          const program = previewProgram?.id === programId ? previewProgram : programs.find((item) => String(item.id) === String(programId))
          if (!program) throw new Error('Programa não encontrado.')
          if (!isCurrent) return
          setProgramName(program.name)
          setSession({ id: `preview-${program.id}`, programId: program.id, professionalName: program.professionalName, modalityId: program.modalidadeId, status: 'PREVIEW', startedAt: null, activities: (program.activities || []).map((activity, index) => ({ ...activity, order: activity.order || index + 1, status: 'PENDING', prescribed: activity.prescribed })) })
          return
        }
        const foundSession = await getSessionState(sessionId)
        if (isCurrent) {
          setProgramName(foundSession.programName || '')
          setSession(foundSession)
          setRequiresSync(false)
          // A reconciliação da sessão depende só do estado persistido; esse nome é complementar.
          void getStudentPrograms({ skipGlobalLoading: true }).then(programs => {
            const name = programs.find(program => program.id === foundSession.programId)?.professionalName
            if (isCurrent && name) setProfessionalName(name)
          }).catch(() => {})
        }
      } catch (error) {
        if (isCurrent) {
          setMessage(getApiErrorMessage(error, 'Não foi possível carregar a sessão.'))
        }
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    }

    loadSession()

    return () => {
      isCurrent = false
    }
  }, [sessionId, programId, isProgramPreview, previewProgram])

  useEffect(() => {
    if (session?.status !== 'IN_PROGRESS') return undefined

    const intervalId = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(intervalId)
  }, [session?.activities, session?.status])

  const showSessionUnavailable = !isLoading && !session

  if (isLoading || showSessionUnavailable) {
    return (
      <main className="start-session-page">
        <StudentHeader />
        <section className="session-details-content">
          <div className="session-details-card" role="status" aria-live="polite">
            {isLoading ? (
              <p>Carregando sessão...</p>
            ) : (
              <>
                <h1>Não foi possível carregar esta sessão</h1>
                <p>{message}</p>
                <StudentButton variant="secondary" className="session-secondary-button" onClick={() => navigate('/sessions/start')}>
                  Iniciar outra sessão
                </StudentButton>
              </>
            )}
          </div>
        </section>
        <AppBottomNav active="todo" />
      </main>
    )
  }

  const activities = [...(session.activities || [])].sort(
    (first, second) => first.order - second.order,
  )
  const completedActivities = activities.filter((activity) => activity.status === 'COMPLETED').length
  const activityCount = activities.length
  const progressPercent = activityCount ? Math.round((completedActivities / activityCount) * 100) : 0
  const sessionEnd = session.finishedAt ? new Date(session.finishedAt).getTime() : now
  const elapsedSessionMs = getDurationFromStart(session.startedAt, sessionEnd)
  const statusTitle = session.status === 'COMPLETED'
    ? completedActivities === activityCount ? 'TREINO CONCLUÍDO' : 'TREINO ENCERRADO COM PENDÊNCIAS'
    : session.status === 'INTERRUPTED' ? 'TREINO INTERROMPIDO' : session.status === 'PAUSED' ? 'TREINO PAUSADO' : 'TREINO EM ANDAMENTO'

  async function reconcileSession() {
    try {
      setSession(await getSessionState(sessionId))
      setRequiresSync(false)
      setTimeActionMessage('Estado conferido no servidor.')
    } catch (error) {
      setRequiresSync(true)
      setTimeActionMessage(getApiErrorMessage(error, 'Conecte-se para conferir a sessão antes de tentar novamente.'))
    }
  }

  async function executeSessionAction(resolvedAction) {
    if (requiresSync || sessionActionPending.current) return false
    sessionActionPending.current = true
    setIsUpdatingSession(true)
    setTimeActionMessage('')

    try {
      const update = {
        pause: pauseSession,
        resume: resumeSession,
        finish: finishSession,
        interrupt: interruptSession,
      }[resolvedAction]
      const updatedSession = await update(session.id)
      setSession(updatedSession)
      setShowFinishConfirm(false)
      if (resolvedAction === 'finish' && updatedSession.status === 'COMPLETED') {
        setRatingSessionId(updatedSession.id)
        setJustFinished(true)
        playSessionCelebration()
      }
      return true
    } catch (error) {
      const status = error.response?.status
      if (!status || status >= 500 || status === 409) {
        setShowFinishConfirm(false)
        setRequiresSync(true)
        await reconcileSession()
      } else setTimeActionMessage(getApiErrorMessage(error, 'Não foi possível atualizar o estado da sessão.'))
      return false
    } finally {
      sessionActionPending.current = false
      setIsUpdatingSession(false)
    }
  }

  async function startPreview() {
    if (previewStartPending.current || previewUncertain || !programId) return
    previewStartPending.current = true
    setIsUpdatingSession(true)
    setTimeActionMessage('')
    try {
      const started = await startSession(programId)
      if (!started?.id) throw new Error('A API não confirmou o identificador da sessão.')
      navigate(`/sessions/${started.id}`, { replace: true, state: { session: started, programName } })
    } catch (error) {
      const status = error.response?.status
      if (!status || status >= 500) {
        try {
          const existing = (await getStudentSessions()).find(item => item.programId === programId && ['IN_PROGRESS', 'PAUSED'].includes(item.status))
          if (existing) { navigate('/sessions/' + existing.id, { replace: true, state: { session: existing } }); return }
        } catch {
          setPreviewUncertain(true)
          setTimeActionMessage('A criação pode ter sido confirmada. Volte aos treinos para conferir antes de reenviar.')
          return
        }
      }
      setTimeActionMessage(getApiErrorMessage(error, 'Não foi possível iniciar a sessão.'))
    } finally {
      previewStartPending.current = false
      setIsUpdatingSession(false)
    }
  }

  async function handleSessionAction(action) {
    const resolvedAction = action === 'toggle'
      ? session.status === 'PAUSED' ? 'resume' : 'pause'
      : action

    if (resolvedAction === 'finish' && completedActivities < activityCount) {
      setTimeActionMessage('')
      setShowFinishConfirm(true)
      return false
    }

    if (resolvedAction === 'interrupt' && !window.confirm('Interromper agora? Os registros feitos até aqui serão mantidos.')) return false

    return executeSessionAction(resolvedAction)
  }

  return (
    <main className="start-session-page">
      <StudentHeader />

      <section className="session-details-content">
        <section className="workout-session-summary" aria-label="Resumo do treino">
          <div className="workout-summary-heading">
            <div>
              <p className="session-eyebrow">{isProgramPreview ? 'VISUALIZAÇÃO DO PROGRAMA' : statusTitle}</p>
              <h1 ref={sessionHeadingRef} tabIndex={-1}>{programName || 'Seu treino'}</h1>
            </div>
            {(session.professionalName || professionalName) && <span className="workout-coach-name">com {session.professionalName || professionalName}</span>}
          </div>

          {!isProgramPreview && <p className="workout-session-times">
            Início: {formatSessionDateTime(session.startedAt) || 'não informado'}
            {session.finishedAt && <> · término: {formatSessionDateTime(session.finishedAt)}</>}
          </p>}

          {!isProgramPreview && <div className="workout-live-clock" aria-live="off">
            <strong>{formatSessionClock(elapsedSessionMs)}</strong>
            <span>Tempo decorrido</span>
          </div>}

          {!isProgramPreview && <div className="workout-progress-copy">
            <strong>{progressPercent}% concluído</strong>
            <span>{completedActivities} de {activityCount} {activityCount === 1 ? 'atividade' : 'atividades'}</span>
          </div>}
          {!isProgramPreview && <div className="workout-progress-track" role="progressbar" aria-label="Progresso do treino" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progressPercent}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>}

          {isProgramPreview ? <div className="workout-preview-actions"><button className="workout-preview-back" type="button" onClick={() => navigate(state?.returnTo || '/sessions/start')}>← <span>Voltar</span></button><StudentButton variant="primary" className="session-start-button" onClick={startPreview} busy={isUpdatingSession} disabled={previewUncertain}>Iniciar sessão</StudentButton></div> : ['IN_PROGRESS', 'PAUSED'].includes(session.status) && (
            <SessionActionSlider
              status={session.status}
              busy={isUpdatingSession || requiresSync}
              onAction={handleSessionAction}
            />
          )}

          {!isProgramPreview && requiresSync && <StudentButton variant="secondary" onClick={reconcileSession}>Conferir sessão</StudentButton>}
          {timeActionMessage && !showFinishConfirm && <p className="session-message" role="alert">{timeActionMessage}</p>}

          {showFinishConfirm && (
            createPortal(<div className="session-confirm-backdrop">
              <section className="session-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="finish-confirm-title" aria-describedby="finish-confirm-description">
                <h2 id="finish-confirm-title">Ainda há atividades pendentes</h2>
                <p id="finish-confirm-description">
                  Você concluiu {completedActivities} de {activityCount} atividades. Se finalizar agora, as atividades restantes serão marcadas como incompletas. Deseja continuar?
                </p>
                {timeActionMessage && <p className="session-message" role="alert">{timeActionMessage}</p>}
                <div className="session-confirm-actions">
                  <StudentButton variant="secondary" className="session-secondary-button" disabled={isUpdatingSession} onClick={() => { setShowFinishConfirm(false); setTimeActionMessage('') }}>
                    Voltar ao treino
                  </StudentButton>
                  <StudentButton variant="primary" className="session-start-button" busy={isUpdatingSession} onClick={() => executeSessionAction('finish')}>
                    {isUpdatingSession ? 'Finalizando...' : 'Finalizar mesmo assim'}
                  </StudentButton>
                </div>
              </section>
            </div>, document.body)
          )}

          {['COMPLETED', 'INTERRUPTED'].includes(session.status) && (
            <p className={`workout-terminal-note${session.status === 'COMPLETED' && justFinished ? ' is-celebrating' : ''}`} role={justFinished ? 'status' : undefined}>{session.status === 'COMPLETED' ? 'Os registros deste treino foram salvos.' : 'Os registros feitos até a interrupção foram salvos.'}{session.status === 'COMPLETED' && justFinished && <span className="workout-celebration-sparkles" aria-hidden="true">✦　✧　✦</span>}</p>
          )}
        </section>

        {['COMPLETED', 'INTERRUPTED'].includes(session.status) && session.timing && session.timing.coverage !== 'intervals' &&
          <p className="session-message">Esta sessão tem dados históricos de tempo parciais.</p>}
        {session.status === 'COMPLETED' && ratingSessionId === session.id && <WorkoutRating
          key={session.id}
          sessionId={session.id}
          onSkip={() => {
            setRatingSessionId(null)
            sessionHeadingRef.current?.focus()
          }}
        />}

        <section className="session-details-card" aria-label="Dados da sessão">
          <div className="session-activity-heading">
            <h2>{isProgramPreview ? 'Atividades do programa' : 'Atividades'}</h2>
            {!isProgramPreview && <span>{activities.length}</span>}
          </div>

          {activities.length ? (
            <ol className="session-activity-list">
              {activities.map((activity, index) => {
                const prescribed = executionSummary(activity.prescribed)
                const executed = executionSummary(recordedExecution(activity))
                return <li key={activity.activityId}>
                  <button
                    type="button"
                    className="session-activity-card"
                    onClick={() => navigate(`/sessions/${session.id}/activities/${activity.activityId}`, {
                      state: { session, activity, programName, previewMode: isProgramPreview, returnTo: isProgramPreview ? `/sessions/preview/${programId}` : undefined },
                    })}
                  >
                    <ExerciseMedia
                      src={activity.midiaUrl}
                      alt={`Demonstração de ${activity.nome || `atividade ${index + 1}`}`}
                      className="session-activity-thumbnail"
                      preview
                      fallback={<span className="session-activity-thumbnail session-activity-thumbnail-empty" role="img" aria-label={`Mídia indisponível para ${activity.nome || `atividade ${index + 1}`}`}>
                        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 18v12m5-17v22m22-22v22m5-17v12M13 24h22" /></svg>
                      </span>}
                    />
                    <span className="session-activity-copy">
                      <span>{activity.nome || `Atividade ${index + 1}`}</span>
                      {!isProgramPreview && <small className={`session-activity-status status-${String(activity.status || 'PENDING').toLowerCase()}`}>
                        {activity.status === 'COMPLETED' ? 'Concluída' : activity.status === 'INCOMPLETE' ? 'Incompleta' : activity.status === 'IN_PROGRESS' ? 'Em execução' : activity.status === 'PAUSED' ? 'Pausada' : activity.status === 'RESTING' ? 'Em descanso' : 'Pendente'}
                      </small>}
                      {getActivityTimeSummary(activity, session, now) && (
                        <small className="session-activity-values">{getActivityTimeSummary(activity, session, now)}</small>
                      )}
                      {prescribed.length > 0 && <small className="session-activity-values">Prescrito: {prescribed.join(' · ')}</small>}
                      {executed.length > 0 && <small className="session-activity-values">
                        {activity.execution?.series?.length > 1 ? 'Executado na última etapa: ' : 'Executado: '}{executed.join(' · ')}
                      </small>}
                    </span>
                  </button>
                  {executionUnits(activity).length > 0 && <details className="session-activity-records">
                    <summary>Ver registros de {activity.nome || 'atividade'}</summary>
                    <ExecutionUnits activity={activity} />
                  </details>}
                </li>
              })}
            </ol>
          ) : (
            <p className="session-activity-empty">Esta sessão não possui atividades.</p>
          )}
        </section>
      </section>
      <AppBottomNav active={session.status === 'COMPLETED' ? 'completed' : 'todo'} />
    </main>
  )
}
