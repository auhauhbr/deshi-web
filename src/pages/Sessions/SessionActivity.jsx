import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getApiErrorMessage } from '../../services/authService.js'
import AppBottomNav from '../../components/AppBottomNav.jsx'
import StudentButton from '../../components/StudentButton.jsx'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE, validarValoresAtividade } from '../../utils/metricas-atividade.js'
import { executionFieldLabel, executionPlan, executionSummary, recordedExecution } from './sessionExecution.js'
import {
  endActivityRest,
  getActivityExecutionFields,
  getStudentSessions,
  pauseActivity,
  resumeActivity,
  startActivity,
  startActivityRest,
  registerExecution,
} from '../../services/sessionService.js'
import './SessionActivity.css'

function formatClock(milliseconds = 0) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return hours
    ? [hours, minutes, remainder].map((part) => String(part).padStart(2, '0')).join(':')
    : [minutes, remainder].map((part) => String(part).padStart(2, '0')).join(':')
}

function elapsedSince(value, now) {
  if (!value) return 0
  const startedAt = new Date(value).getTime()
  return Number.isFinite(startedAt) ? Math.max(0, now - startedAt) : 0
}

function playCue(frequency = 740) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    const context = new AudioContextClass()
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.12, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.22)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.22)
    oscillator.onended = () => context.close()
  } catch { /* Audio is an optional cue; the visual state remains available. */ }
}

function ActionIcon({ kind }) {
  if (kind === 'play') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z" /></svg>
  if (kind === 'check') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7" /></svg>
  if (kind === 'rest') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v3m0 12v3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M3 12h3m12 0h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /><circle cx="12" cy="12" r="5" /></svg>
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
}

function ExerciseFallback({ label }) {
  return (
    <div className="activity-player-no-media" role="img" aria-label={`Imagem não cadastrada para ${label}`}>
      <svg viewBox="0 0 72 72" aria-hidden="true"><path d="M13 28v16m8-24v32m30-32v32m8-24v16M21 36h30" /></svg>
      <span>Imagem não cadastrada</span>
    </div>
  )
}

function SessionActivity() {
  const { sessionId, activityId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const isPreviewMode = Boolean(state?.previewMode)
  const previewReturnTo = state?.returnTo || `/sessions/${sessionId}`
  const cachedSession = state?.session?.id === sessionId ? state.session : null
  const cachedActivity = state?.activity?.activityId === activityId ? state.activity : null
  const [session, setSession] = useState(cachedSession)
  const [activity, setActivity] = useState(cachedActivity)
  const [loading, setLoading] = useState(!cachedSession || !cachedActivity)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [entries, setEntries] = useState({})
  const [fields, setFields] = useState(null)
  const [retryFields, setRetryFields] = useState(0)
  const actionPending = useRef(false)
  const roundAlarmed = useRef(false)
  const previousRestAttempt = useRef(null)
  const needsFields = !isPreviewMode && ['PENDING', 'IN_PROGRESS', 'PAUSED', 'RESTING'].includes(activity?.status)

  useEffect(() => {
    if (!needsFields) return undefined
    const controller = new AbortController()
    getActivityExecutionFields(sessionId, activityId, controller.signal).then(data => {
      if (!controller.signal.aborted) setFields({ activityId, attempt: retryFields, data })
    }, error => {
      if (!controller.signal.aborted) setFields({ activityId, attempt: retryFields, error: getApiErrorMessage(error, 'Não foi possível carregar as métricas da atividade.') })
    })
    return () => controller.abort()
  }, [activityId, needsFields, retryFields, sessionId])

  useEffect(() => {
    if (cachedSession && cachedActivity) return undefined
    let current = true

    async function loadActivity() {
      try {
        const sessions = cachedSession ? [] : await getStudentSessions()
        const foundSession = cachedSession || sessions.find((item) => item.id === sessionId)
        const foundActivity = cachedActivity || foundSession?.activities?.find((item) => item.activityId === activityId)
        if (!foundSession || !foundActivity) {
          if (current) setMessage('Não foi possível encontrar esta atividade na sessão.')
          return
        }
        if (current) {
          setSession(foundSession)
          setActivity(foundActivity)
        }
      } catch (error) {
        if (current) setMessage(getApiErrorMessage(error, 'Não foi possível carregar a atividade.'))
      } finally {
        if (current) setLoading(false)
      }
    }

    loadActivity()
    return () => { current = false }
  }, [activityId, cachedActivity, cachedSession, sessionId])

  useEffect(() => {
    if (session?.status !== 'IN_PROGRESS' || !['IN_PROGRESS', 'PAUSED', 'RESTING'].includes(activity?.status)) return undefined
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [activity?.status, session?.status])

  const fieldResult = fields?.activityId === activityId && fields.attempt === retryFields ? fields : null
  const { counted, round, count, roundTarget, inputFields, restTarget } = executionPlan(fieldResult?.data ?? [], activity?.prescribed)
  const previousSets = activity?.execution?.series ?? []
  const activeSet = Math.min(previousSets.length + 1, count)
  const tracking = activity?.timeTracking ?? {}
  const sessionActive = session?.status === 'IN_PROGRESS'
  const elapsedActive = (tracking.activeTimeMs ?? 0) + (sessionActive && activity?.status === 'IN_PROGRESS' ? elapsedSince(tracking.activeStartedAt, now) : 0)
  const elapsedPause = (tracking.pauseTimeMs ?? 0) + (sessionActive && activity?.status === 'PAUSED' ? elapsedSince(tracking.pauseStartedAt, now) : 0)
  const elapsedRest = (tracking.restTimeMs ?? 0) + (sessionActive && activity?.status === 'RESTING' ? elapsedSince(tracking.restStartedAt, now) : 0)
  // Tempos acumulados no servidor excluem pausas e sobrevivem ao retorno para a atividade.
  const blockMs = Math.max(0, elapsedActive - previousSets.reduce((total, item) => total + (item.durationMs ?? 0), 0))
  const restMs = Math.max(0, elapsedRest - previousSets.reduce((total, item) => total + (item.restMs ?? 0), 0))
  const roundRemaining = Math.max(0, roundTarget - Math.floor(blockMs / 1000))
  const restRemaining = Math.max(0, restTarget - Math.floor(restMs / 1000))

  const updateActivity = useCallback((next) => {
    const item = next.activities.find((candidate) => candidate.activityId === activityId)
    setActivity(current => ({ ...current, ...item }))
    setSession(current => ({ ...current, ...next }))
    setNow(Date.now())
  }, [activityId])

  const runAction = useCallback(async (action) => {
    if (!sessionActive || actionPending.current) return
    actionPending.current = true
    setBusy(true)
    setMessage('')
    try {
      updateActivity(await action(sessionId, activityId))
      if (action === endActivityRest) playCue(880)
    } catch (error) {
      setMessage(getApiErrorMessage(error, 'Não foi possível atualizar a atividade. Tente novamente.'))
    } finally {
      actionPending.current = false
      setBusy(false)
    }
  }, [activityId, sessionActive, sessionId, updateActivity])

  useEffect(() => {
    if (!roundTarget || activity?.status !== 'IN_PROGRESS' || !sessionActive || roundRemaining > 0) {
      roundAlarmed.current = false
      return
    }
    if (!roundAlarmed.current) { roundAlarmed.current = true; playCue(990) }
  }, [activity?.status, roundRemaining, roundTarget, sessionActive])

  useEffect(() => {
    if (!sessionActive || activity?.status !== 'RESTING' || !restTarget || restRemaining > 0 || busy || !tracking.restStartedAt) return
    if (previousRestAttempt.current === tracking.restStartedAt) return
    previousRestAttempt.current = tracking.restStartedAt
    void runAction(endActivityRest)
  }, [activity?.status, busy, restRemaining, restTarget, runAction, sessionActive, tracking.restStartedAt])

  function returnToSession(nextSession = session, nextActivity = activity) {
    if (isPreviewMode) {
      navigate(previewReturnTo, { state: { program: state?.program || null, returnTo: '/sessions/start' } })
      return
    }
    navigate(`/sessions/${sessionId}`, {
      state: {
        session: nextSession,
        programName: state?.programName,
        activity: nextActivity,
      },
    })
  }

  if (loading || !activity || !session) {
    return <>
      <main className="activity-player-page activity-player-loading">
        <button type="button" className="activity-player-back" onClick={() => navigate(`/sessions/${sessionId}`)} aria-label="Voltar ao treino">←</button>
        <p role={loading ? 'status' : 'alert'}>{loading ? 'Carregando atividade...' : message || 'Atividade indisponível.'}</p>
      </main>
      <AppBottomNav active="todo" />
    </>
  }

  const label = activity.nome || 'Atividade'
  const activityTime = activity.status === 'RESTING' ? elapsedRest : activity.status === 'PAUSED' ? elapsedPause : elapsedActive
  const isSessionPaused = session.status === 'PAUSED'
  const mainAction = {
    PENDING: { action: startActivity, label: 'Iniciar atividade', icon: 'play' },
    IN_PROGRESS: { action: pauseActivity, label: 'Pausar atividade', icon: 'pause' },
    PAUSED: { action: resumeActivity, label: 'Retomar atividade', icon: 'play' },
    RESTING: { action: endActivityRest, label: round && !restTarget ? `Iniciar round ${activeSet}` : 'Encerrar descanso', icon: 'play' },
  }[activity.status]
  const currentBlock = round ? 'round' : 'série'
  const finalSet = activeSet >= count

  async function saveRecord() {
    if (actionPending.current || !sessionActive || activity.status !== 'IN_PROGRESS' || !fieldResult?.data || (roundTarget && roundRemaining > 0)) return
    const { errors, valores } = validarValoresAtividade(inputFields, entries)
    if (Object.keys(errors).length) {
      setMessage(Object.values(errors)[0])
      document.getElementById('execution-' + Object.keys(errors)[0])?.focus()
      return
    }
    const values = roundTarget ? { ...valores, duracaoRoundSegundos: Math.floor(blockMs / 1000) } : valores
    const record = { ...(counted && { number: activeSet }), values, durationMs: blockMs, restMs }
    setMessage('')
    if (finalSet) {
      navigate(`/sessions/${sessionId}/executions/${activityId}`, {
        state: { session, activity, programName: state?.programName, finalSeries: record, round },
      })
      return
    }
    actionPending.current = true
    setBusy(true)
    try {
      updateActivity(await registerExecution(sessionId, {
        activityId, seriesNumber: activeSet, values, durationMs: blockMs, restMs, status: 'IN_PROGRESS',
      }))
      setEntries({})
      playCue(620)
      if (restTarget || round) updateActivity(await startActivityRest(sessionId, activityId))
    } catch (error) {
      setMessage(getApiErrorMessage(error, 'Não foi possível atualizar o registro. Confira o progresso e tente novamente.'))
    } finally {
      actionPending.current = false
      setBusy(false)
    }
  }

  const pendingPrescriptions = Object.entries(activity.prescribed ?? {}).filter(([key]) => Object.hasOwn(METRICAS_ATIVIDADE, key))
  const historicalExecution = executionSummary(recordedExecution(activity))

  return (
    <>
    <main className="activity-player-page">
      <div className="activity-player-backdrop" aria-hidden="true">
        <ExerciseMedia
          src={activity.midiaUrl}
          alt=""
          preview
          shouldPlay={session.status === 'IN_PROGRESS' && activity.status === 'IN_PROGRESS'}
          loop
          fallback={<ExerciseFallback label={label} />}
        />
      </div>
      <div className="activity-player-scrim" aria-hidden="true" />

      <header className="activity-player-header">
        <button type="button" className={`activity-player-back${isPreviewMode ? ' activity-player-back--preview' : ''}`} onClick={() => returnToSession()} aria-label="Voltar ao programa">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <span>ATIVIDADE {activity.order}</span>
      </header>

      <section className="activity-player-main" aria-label={label}>
        <div className="activity-player-title">
          <span className={`activity-state-pill state-${activity.status.toLowerCase()}`}>
            {activity.status === 'PENDING' ? 'Pronta para começar' : activity.status === 'IN_PROGRESS' ? 'Em execução' : activity.status === 'PAUSED' ? 'Pausada' : activity.status === 'RESTING' ? 'Em descanso' : activity.status === 'COMPLETED' ? 'Concluída' : 'Incompleta'}
          </span>
          <h1>{label}</h1>
          {activity.descricao && <p>{activity.descricao}</p>}
        </div>

        {!isPreviewMode && <div className="activity-player-clock" aria-live="off">
          <strong>{formatClock(activityTime)}</strong>
          <span>{activity.status === 'RESTING' ? 'Descanso' : activity.status === 'PAUSED' ? 'Pausa' : 'Tempo de execução'}</span>
        </div>}

        {pendingPrescriptions.length > 0 && <dl className="activity-prescription" aria-label="Prescrição do profissional">
          {pendingPrescriptions.map(([key, value]) => {
            const { label: title, unidade } = METRICAS_ATIVIDADE[key]
            return <div key={key}><dt>{title}</dt><dd>{value}{['s', 'm', 'kg'].includes(unidade) ? ' ' + UNIDADES_ATIVIDADE[unidade] : ''}</dd></div>
          })}
        </dl>}
        {!needsFields && historicalExecution.length > 0 &&
          <p aria-label="Valores executados">{historicalExecution.join(' · ')}</p>}
        {needsFields && !fieldResult && <p role="status">Carregando métricas…</p>}
        {fieldResult?.error && <div className="activity-player-controls">
          <p role="alert">{fieldResult.error}</p>
          <StudentButton variant="secondary" onClick={() => setRetryFields(attempt => attempt + 1)}>Tentar carregar métricas</StudentButton>
        </div>}

        {['IN_PROGRESS', 'RESTING', 'PAUSED'].includes(activity.status) && (
          <section className="activity-set-panel" aria-label="Registro da atividade">
            <div className="activity-set-heading">
              <span>{counted ? `${currentBlock.toUpperCase()} ${activeSet} DE ${count}` : 'REGISTRO DA ATIVIDADE'}</span>
              {(activity.status === 'RESTING' || roundTarget > 0) && <strong>
                {formatClock((activity.status === 'RESTING' ? restRemaining : roundRemaining) * 1000)}
              </strong>}
            </div>
            {activity.status === 'RESTING' && <p role="status">{restTarget ? 'Descanso em andamento.' : 'Comece a próxima etapa quando estiver pronto.'}</p>}
            {activity.status === 'PAUSED' && <p role="status">Atividade pausada. Retome quando estiver pronto para continuar.</p>}
            {activity.status === 'IN_PROGRESS' && !isSessionPaused && fieldResult?.data && <>
              {roundTarget > 0 && <p role="status">{roundRemaining ? 'Execute o round no seu ritmo.' : 'Meta de duração alcançada. Registre para continuar.'}</p>}
              {!fieldResult.data.length && <p>Atividade sem métricas cadastradas. Registre a conclusão quando terminar.</p>}
              {inputFields.map((field) => <label key={field.chave}>{executionFieldLabel(field)}{field.obrigatorio ? '' : ' (opcional)'}
                <input id={`execution-${field.chave}`} type="text" inputMode={field.tipo === 'decimal' ? 'decimal' : 'numeric'}
                  aria-label={executionFieldLabel(field)} required={field.obrigatorio}
                  value={entries[field.chave] ?? ''} placeholder={String(activity.prescribed?.[field.chave] ?? '')}
                  onChange={(event) => setEntries(current => ({ ...current, [field.chave]: event.target.value }))} disabled={busy} />
              </label>)}
              <StudentButton variant="primary" className="activity-main-action activity-set-panel-action" onClick={saveRecord}
                disabled={busy || roundRemaining > 0}>{finalSet ? round && roundTarget ? 'Terminar último round' : 'Concluir atividade'
                  : round ? restTarget ? 'Terminar round e descansar' : 'Terminar round'
                    : restTarget ? 'Registrar série e descansar' : 'Registrar série'}</StudentButton>
            </>}
            {!isPreviewMode && !isSessionPaused && mainAction && (
              <StudentButton variant="secondary" className="activity-set-control activity-set-panel-action" onClick={() => runAction(mainAction.action)} disabled={!fieldResult?.data} busy={busy}>
                {busy ? <span className="activity-action-spinner" aria-hidden="true" /> : <ActionIcon kind={mainAction.icon} />}
                {busy ? 'Atualizando...' : mainAction.label}
              </StudentButton>
            )}
            {isSessionPaused && <p className="activity-session-paused-note" role="status">O treino está pausado. Retome a sessão para usar os controles desta atividade.</p>}
          </section>
        )}

        {!isPreviewMode && (activity.status === 'PENDING' || ['COMPLETED', 'INCOMPLETE'].includes(activity.status) || message) && <div className="activity-player-controls">
          {activity.status === 'PENDING' && (isSessionPaused
            ? <p className="activity-session-paused-note" role="status">O treino está pausado. Retome a sessão para iniciar esta atividade.</p>
            : mainAction && <StudentButton variant="primary" className="activity-main-action" onClick={() => runAction(mainAction.action)} disabled={!fieldResult?.data} busy={busy}>
              {busy ? <span className="activity-action-spinner" aria-hidden="true" /> : <ActionIcon kind={mainAction.icon} />}
              {busy ? 'Atualizando...' : mainAction.label}
            </StudentButton>)}
          {message && <p className="activity-player-message" role="alert">{message}</p>}
        </div>}
      </section>
    </main>
    <AppBottomNav active="todo" />
    </>
  )
}

export default SessionActivity
