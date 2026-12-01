import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import StudentButton from '../../components/StudentButton.jsx'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import { sessionActivityMedia } from '../../utils/catalogMedia.js'
import ModalityIcon from '../../components/ModalityIcon.jsx'
import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE, validarValoresAtividade } from '../../utils/metricas-atividade.js'
import { addSessionObservation, endActivityRest, getActivityExecutionFields, pauseActivity, recordSessionUnit, resumeActivity, reviseSessionUnit, startActivity } from '../../services/sessionService.js'
import { clock, editableExecutionFields, executionPlan, executionUnits, measuredField, measuredWindow, preparedExecution } from './sessionExecution.js'
import { useActivitySession } from './useActivitySession.js'
import SessionGesture from './SessionGesture.jsx'
import MetricAdjustment from './MetricAdjustment.jsx'
import ExecutionUnits from './ExecutionUnits.jsx'
import './SessionActivity.css'

export default function SessionActivityPage() {
  const { sessionId, activityId } = useParams()
  return <SessionActivity key={sessionId + ':' + activityId} sessionId={sessionId} activityId={activityId} />
}

function SessionActivity({ sessionId, activityId }) {
  const { state } = useLocation()
  const navigate = useNavigate()
  const preview = Boolean(state?.previewMode)
  const cached = state?.session?.id === sessionId ? state.session : null
  const { session, busy, verified, now, message, setMessage, change, refresh } = useActivitySession(sessionId, cached, preview)
  const activity = session?.activities?.find((item) => item.activityId === activityId)
  const [definitions, setDefinitions] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [correction, setCorrection] = useState(null)
  const [observation, setObservation] = useState('')
  const sessionEnded = ['COMPLETED', 'INTERRUPTED'].includes(session?.status)
  const needsFields = !preview && !sessionEnded && Boolean(activity) && ['PENDING', 'IN_PROGRESS', 'PAUSED', 'RESTING'].includes(activity.status)
  const snapshot = activity?.fieldSnapshot

  useEffect(() => {
    if (!needsFields || snapshot) return undefined
    const controller = new AbortController()
    getActivityExecutionFields(sessionId, activityId, controller.signal).then(data => {
      if (!controller.signal.aborted) setDefinitions({ attempt, data })
    }, () => {
      if (!controller.signal.aborted) setDefinitions({ attempt, error: true })
    })
    return () => controller.abort()
  }, [activityId, attempt, needsFields, sessionId, snapshot])

  function back() {
    const path = preview ? state?.returnTo || '/sessions/start' : '/sessions/' + sessionId
    navigate(path, { state: preview ? { returnTo: '/sessions/start' } : { session, programName: session?.programName ?? state?.programName } })
  }

  if (!activity) return <main className="activity-player-page activity-player-loading">
    <button type="button" className="activity-player-back" onClick={back} aria-label="Voltar à sessão"><ArrowLeft /></button>
    <p role={message ? 'alert' : 'status'}>{message || 'Carregando atividade…'}</p>
    {message && <StudentButton onClick={() => void refresh()}>Conferir sessão</StudentButton>}
  </main>

  const fieldResult = definitions?.attempt === attempt ? definitions : null
  const fields = snapshot ?? fieldResult?.data
  const editable = editableExecutionFields(fields ?? [])
  const plan = executionPlan(fields ?? [], activity.prescribed)
  const units = executionUnits(activity)
  const latest = units.at(-1)
  const number = units.length + 1
  const resting = activity.status === 'RESTING'
  const running = activity.status === 'IN_PROGRESS'
  const paused = session.status === 'PAUSED'
  const terminal = ['COMPLETED', 'INCOMPLETE'].includes(activity.status)
  const live = session.status === 'IN_PROGRESS'
  const accessible = verified && live && !busy && Boolean(fields)
  const draftValues = draft?.number === number ? draft.values : preparedExecution(activity, editable, latest)
  const correctionActive = correction?.number === latest?.number && Boolean(correction) && resting
  const entries = correctionActive ? correction.values : draftValues
  const tracking = activity.timeTracking ?? {}
  const restMs = measuredWindow(tracking.restIntervals, latest?.executedAt, now, live && resting)
  const durationMs = measuredWindow(tracking.activeIntervals, latest?.executedAt, now, live && running)
  const activityPauseMs = measuredWindow(tracking.pauseIntervals, latest?.executedAt, now, live && activity.status === 'PAUSED')
  const restTarget = activity.prescribed?.descansoSegundos
  const restDiff = restTarget == null ? null : Math.floor(restMs / 1000) - restTarget
  const clockValue = resting ? restTarget == null ? restMs : Math.abs(restDiff) * 1000 : activity.status === 'PAUSED' ? activityPauseMs : durationMs
  const unitName = plan.round ? 'round' : plan.counted ? 'série' : 'atividade'
  const unitOrdinal = plan.round ? `Round ${number}` : `Série ${number}`
  const unitArticle = plan.round ? 'o' : 'a'
  const followingUnit = plan.round ? 'o próximo round' : 'a próxima série'
  const label = activity.nome || 'Atividade'
  const actions = {
    PENDING: { label: 'Iniciar atividade', hint: 'Toque em qualquer lugar para iniciar', run: startActivity },
    IN_PROGRESS: { label: 'Pausar atividade', hint: 'Toque para pausar', run: pauseActivity },
    PAUSED: { label: 'Retomar atividade', hint: 'Toque para retomar', run: resumeActivity },
    RESTING: {
      label: plan.round ? 'Iniciar próximo round' : 'Iniciar próxima série',
      hint: `Toque para iniciar ${followingUnit}`,
      run: endActivityRest,
    },
  }
  const action = actions[activity.status]
  const statusLabel = preview ? 'Prévia' : paused ? 'Treino pausado' : {
    PENDING: sessionEnded ? 'Atividade não realizada' : 'Pronta',
    IN_PROGRESS: 'Em execução',
    PAUSED: 'Pausada',
    RESTING: 'Descanso',
    COMPLETED: 'Atividade concluída',
    INCOMPLETE: 'Atividade incompleta',
  }[activity.status]
  const next = session.activities.find((item) => item.order > activity.order && item.status !== 'COMPLETED')

  function tap() {
    if (!action || !accessible || correctionActive) return
    void change(() => action.run(sessionId, activityId))
  }

  function openNext() {
    if (!next || !live) { back(); return }
    navigate(`/sessions/${sessionId}/activities/${next.activityId}`, { state: { session, programName: session.programName } })
  }

  function editValue(value) {
    const values = { ...entries, [sheet]: value }
    if (correctionActive) setCorrection({ ...correction, values })
    else setDraft({ number, values })
    setMessage('')
    setSheet(null)
  }

  function validate(values) {
    const manual = editable.filter(field => !measuredField(field) || values[field.chave]?.trim())
    const result = validarValoresAtividade(manual, values)
    const missing = Object.keys(result.errors)[0]
    if (missing) { setMessage(result.errors[missing]); setSheet(missing); return null }
    return result.valores
  }

  async function confirmUnit() {
    if (!accessible || !running) return
    const values = validate(draftValues)
    if (values && await change(() => recordSessionUnit(sessionId, activityId, { number, values }))) setDraft(null)
  }

  async function confirmCorrection() {
    const values = validate(entries)
    if (!values) return
    const outcome = await change(() => reviseSessionUnit(sessionId, activityId, {
      number: correction.number, revision: correction.revision, values
    }))
    // Uma nova leitura pode mudar a revisão ou encerrar o descanso, inclusive após resposta perdida.
    if (outcome) setCorrection(null)
  }

  function beginCorrection() {
    setCorrection({
      number: latest.number, revision: latest.updatedAt ?? latest.executedAt,
      values: preparedExecution(activity, editable, latest, { correction: true })
    })
  }

  const fieldToEdit = editable.find(field => field.chave === sheet)
  const currentRevision = latest?.updatedAt ?? latest?.executedAt
  const staleCorrection = correctionActive && correction.revision !== currentRevision
  const programModality = session.modalityId ?? state?.program?.modalidadeId
  const showGesture = !preview && !sessionEnded && action && !correctionActive && !paused

  return <main className="activity-player-page" data-activity-state={activity.status}>
    <div className="activity-player-backdrop">
      <ExerciseMedia src={sessionActivityMedia(activity)} alt={`Demonstração de ${label}`} className="activity-demonstration"
        shouldPlay={preview || live && (running || activity.status === 'PENDING')} interactive={false} loop
        fallback={<div className="activity-player-no-media" role="img" aria-label="Demonstração indisponível">
          <ModalityIcon modalityId={programModality} size={64} aria-hidden="true" />
        </div>} />
    </div>
    <header className="activity-player-header">
      <button type="button" className="activity-player-back" onClick={back} aria-label="Voltar à sessão"><ArrowLeft /></button>
      <span>Atividade {activity.order} de {session.activities.length}</span>
    </header>
    {showGesture && <SessionGesture label={action.label} hint={action.hint}
      holdHint={running ? `Segure para concluir ${unitArticle} ${unitName}` : undefined}
      disabled={!accessible || Boolean(fieldToEdit)} busy={busy} onTap={tap} onHold={running ? confirmUnit : undefined} />}

    <section className="activity-player-main" aria-labelledby="activity-player-name">
      <div className="activity-player-stage">
        <div className="activity-player-title">
          <p className="activity-player-status" role="status">{statusLabel}</p>
          <h1 id="activity-player-name">{label}</h1>
        </div>
        {!preview && !terminal && !sessionEnded && <div className="activity-player-clock" aria-live="off">
          <strong>{resting && restDiff > 0 ? '+' : ''}{clock(clockValue)}</strong>
          {resting && restTarget != null && <small>{restDiff > 0 ? 'Descanso extra · ' : restDiff === 0 ? 'Meta atingida · ' : ''}
            Meta {clock(restTarget * 1000)} · realizado {clock(restMs)}</small>}
          {plan.counted && <small>{resting ? 'A seguir · ' : ''}{unitOrdinal} de {plan.count}</small>}
        </div>}
      </div>

      <div className="activity-player-panel">
        {preview && <dl className="activity-metric-cards" aria-label="Metas prescritas">
          {Object.entries(activity.prescribed ?? {}).filter(([key]) => Object.hasOwn(METRICAS_ATIVIDADE, key)).map(([key, value]) => {
            const { label, unidade } = METRICAS_ATIVIDADE[key]
            return <div className="activity-metric-card" key={key}><dt>{label}</dt><dd>{value} {UNIDADES_ATIVIDADE[unidade]}</dd></div>
          })}
        </dl>}

        {!preview && !terminal && fields && editable.length > 0 && <>
          {(correctionActive || resting) && <p className="activity-inline-note">
            {correctionActive ? `Corrigindo ${unitName} ${latest.number}` : `Valores para ${followingUnit}`}
          </p>}
          <div className="activity-metric-cards" role="group" aria-label={correctionActive ? 'Corrigir registro anterior' : 'Valores preparados'}>
          {editable.map(field => {
            const { chave, unidade } = field
            const entry = entries[chave]
            const prescribed = activity.prescribed?.[chave]
            const unit = ['kg', 'm', 's'].includes(unidade) ? ' ' + UNIDADES_ATIVIDADE[unidade] : ''
            return <button type="button" className="activity-metric-card" key={chave} disabled={!accessible || staleCorrection} onClick={() => setSheet(chave)}
              aria-label={'Ajustar ' + METRICAS_ATIVIDADE[chave].label}>
              <small>{METRICAS_ATIVIDADE[chave].label}</small>
              <strong>{entry?.trim() ? entry + unit : measuredField(field) ? 'Cronômetro' : 'Em aberto'}</strong>
              <span>{prescribed !== undefined ? 'Meta ' + prescribed + unit : 'Sem meta prescrita'}</span>
            </button>
          })}
          </div>
        </>}
        {!preview && !terminal && !fields && !fieldResult?.error && <p role="status">Carregando métricas…</p>}
        {fieldResult?.error && !snapshot && <StudentButton variant="secondary" onClick={() => setAttempt(value => value + 1)}>Tentar carregar métricas</StudentButton>}
        {paused && <p className="activity-inline-note">Treino pausado · retome na tela da sessão.</p>}
        {message && <p className="activity-inline-note" role="alert">{message}</p>}
        {!preview && !verified && message && <StudentButton variant="secondary" onClick={() => void refresh()}>Conferir sessão</StudentButton>}

        {showGesture && (running || resting && latest?.status) && <div className="activity-controls">
          {running && <StudentButton variant="secondary" disabled={!accessible} onClick={confirmUnit}>
            {plan.counted ? `Registrar ${unitName}` : 'Concluir atividade'}
          </StudentButton>}
          {resting && latest?.status && <StudentButton variant="secondary" disabled={!accessible} onClick={beginCorrection}>Corrigir {unitName} anterior</StudentButton>}
        </div>}
        {correctionActive && <div className="activity-controls">
          <StudentButton variant="secondary" onClick={() => setCorrection(null)}>Cancelar correção</StudentButton>
          <StudentButton onClick={confirmCorrection} disabled={!accessible || staleCorrection}>Salvar correção</StudentButton>
          {staleCorrection && <p role="alert">O registro mudou. Feche a correção e abra novamente.</p>}
        </div>}

        {terminal && <>
          {live && <div className="activity-controls"><StudentButton onClick={openNext} disabled={!verified || busy}>{next ? 'Próxima atividade' : 'Revisar sessão'}</StudentButton></div>}
          {units.length > 0 && <details className="activity-observation">
            <summary>Ver registros</summary>
            <ExecutionUnits activity={activity} />
          </details>}
          {live && <details className="activity-observation">
            <summary>Observação para seu profissional</summary>
            <form onSubmit={async (event) => {
              event.preventDefault()
              if (observation.trim() && await change(() => addSessionObservation(sessionId, activityId, observation.trim()))) setObservation('')
            }}>
              <textarea aria-label="Observação" rows={2} maxLength={2000} value={observation} onChange={event => setObservation(event.target.value)} />
              <StudentButton type="submit" disabled={!verified || busy || !observation.trim()}>Salvar observação</StudentButton>
            </form>
          </details>}
        </>}
      </div>
      {fieldToEdit && <MetricAdjustment field={fieldToEdit} initial={entries[sheet]} onSave={editValue} onClose={() => setSheet(null)} />}
    </section>
  </main>
}
