import { getStoredUser } from '../../services/authService.js'
import { getProgramSelectionContext, writeProgramDraft } from '../../services/programDraft.js'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Check, Dumbbell, Target } from 'lucide-react'
import PageAppBar from '../../components/PageAppBar.jsx'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import { listarAtividades } from '../../services/atividades.service.js'
import { buscarCamposAtividade, criarConfiguracaoAtividade } from '../../services/configuracoes-atividades.service.js'
import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE, validarValoresAtividade } from '../../utils/metricas-atividade.js'
import DefinirInformacoes from './DefinirInformacoes.jsx'
import './ConfigurarAtividade.css'

const SEM_DEFINICAO = 'Defina os campos da atividade antes de configurá-la.'

function ValoresAtividade({ atividade, campos, programContext, onProgramConfigured }) {
  const atividadeId = atividade.id
  const [entradas, setEntradas] = useState({})
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState(null)
  const [saving, setSaving] = useState(false)
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending.current || feedback?.type === 'success') return
    const result = validarValoresAtividade(campos, entradas, event.currentTarget)
    setErrors(result.errors)
    setFeedback(null)
    const firstError = Object.keys(result.errors)[0]
    if (firstError) {
      event.currentTarget.elements.namedItem(firstError)?.focus()
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setSaving(true)
    try {
      if (programContext) {
        if (!controller.signal.aborted) onProgramConfigured({ ...atividade, valores: result.valores })
      } else {
        await criarConfiguracaoAtividade(atividadeId, result.valores, controller.signal)
        if (!controller.signal.aborted) setFeedback({ type: 'success', message: 'Configuração padrão salva com sucesso.' })
      }
    } catch (failure) {
      if (!controller.signal.aborted) setFeedback({ type: 'error', message: failure.message })
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  return (
    <form className="activity-form configuration-form" onSubmit={handleSubmit} noValidate aria-busy={saving}>
      <div className="configuration-form__heading">
        <div><span className="configuration-form__eyebrow">{programContext ? 'Metas deste programa' : 'Configuração padrão'}</span><h3>Prescrição</h3><p>{programContext ? 'Defina os alvos que o aluno deverá seguir neste exercício.' : 'Informe os valores padrão para esta atividade.'}</p></div>
        <span className="configuration-form__count"><Target size={16} aria-hidden="true" />{campos.length} {campos.length === 1 ? 'campo' : 'campos'}</span>
      </div>
      <div className="configuration-form__fields">
        {campos.map(({ chave, tipo, obrigatorio, unidade, min, max }, index) => (
          <div className="field metric-value-field" key={chave} style={{ '--metric-index': index }}>
            <div className="metric-label">
              <label htmlFor={`value-${chave}`}>{METRICAS_ATIVIDADE[chave].label}</label>
              {obrigatorio ? <span className="metric-required-badge">Obrigatório</span> : <span id={`optional-${chave}`}>Opcional</span>}
            </div>
            <div className="metric-input">
              <input id={`value-${chave}`} name={chave} type="number" inputMode={tipo === 'decimal' ? 'decimal' : 'numeric'} step={tipo === 'decimal' ? 'any' : '1'} min={min} max={max} required={obrigatorio} value={entradas[chave] ?? ''} disabled={saving} aria-invalid={Boolean(errors[chave])} aria-describedby={[`unit-${chave}`, !obrigatorio && `optional-${chave}`, errors[chave] && `error-${chave}`].filter(Boolean).join(' ')} onChange={(event) => {
                setEntradas((current) => ({ ...current, [chave]: event.target.value }))
                setErrors((current) => ({ ...current, [chave]: '' }))
                setFeedback(null)
              }} />
              <span id={`unit-${chave}`}>{UNIDADES_ATIVIDADE[unidade]}</span>
            </div>
            {errors[chave] && <p id={`error-${chave}`} className="field-error" role="alert">{errors[chave]}</p>}
          </div>
        ))}
      </div>
      {feedback && <p className={`feedback ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.message}</p>}
      {saving && <p className="catalog-status" role="status">Salvando configuração...</p>}
      <button className="primary-button configuration-submit" type="submit" disabled={saving || feedback?.type === 'success'}><span>{saving ? 'Salvando...' : programContext ? 'Adicionar metas ao programa' : 'Salvar configuração padrão'}</span>{saving ? null : feedback?.type === 'success' ? <Check size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}</button>
    </form>
  )
}

function CamposAtividade({ atividade, programContext, onProgramConfigured }) {
  const [state, setState] = useState({ phase: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const region = useRef(null)
  const focusAfterDefinition = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    buscarCamposAtividade(atividade.id, controller.signal)
      .then((campos) => {
        if (!controller.signal.aborted) setState({ phase: 'ready', campos })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status === 409 && error.message.trim() === SEM_DEFINICAO && atividade.origem === 'PERSONALIZADA') {
          setState({ phase: 'define' })
        } else setState({ phase: error.status === 404 ? 'not-found' : 'error', error: error.message })
      })
    return () => controller.abort()
  }, [atividade.id, atividade.origem, attempt])

  useEffect(() => {
    if (state.phase === 'ready' && focusAfterDefinition.current) {
      region.current?.querySelector('input')?.focus()
      focusAfterDefinition.current = false
    }
  }, [state.phase])

  function reload() {
    setState({ phase: 'loading' })
    setAttempt((value) => value + 1)
  }

  return (
    <section ref={region} aria-label="Informações da atividade" aria-busy={state.phase === 'loading'}>
      {state.phase === 'loading' && <div className="empty-state" role="status"><span className="loading-dot" aria-hidden="true" />Carregando campos...</div>}
      {state.phase === 'not-found' && <p className="feedback error" role="alert">Atividade não encontrada.</p>}
      {state.phase === 'error' && <div className="empty-state"><p className="feedback error" role="alert">{state.error}</p><button className="secondary-button compact-button" type="button" onClick={reload}>Tentar novamente</button></div>}
      {state.phase === 'define' && <DefinirInformacoes atividadeId={atividade.id} onDefined={() => { focusAfterDefinition.current = true; reload() }} />}
      {state.phase === 'ready' && <ValoresAtividade atividade={atividade} campos={state.campos} programContext={programContext} onProgramConfigured={onProgramConfigured} />}
    </section>
  )
}

function ConfigurarAtividade({ atividadeId, programContext, returnTo }) {
  const navigate = useNavigate()
  const selection = programContext.atividadeSelecionada
  const programModalidadeId = programContext.programDraft.modalidadeId
  const selectedActivity = selection?.id === atividadeId && selection.modalidadeId === programModalidadeId ? selection : null
  const [state, setState] = useState({ phase: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (selectedActivity) return undefined
    const controller = new AbortController()
    listarAtividades({ modalidadeId: programModalidadeId }, controller.signal, { skipGlobalLoading: true })
      .then((atividades) => {
        if (controller.signal.aborted) return
        const atividade = atividades.find((item) => item.id === atividadeId)
        if (!atividade) setState({ phase: 'not-found' })
        else if (programModalidadeId && atividade.modalidadeId !== programModalidadeId) setState({ phase: 'error', error: 'Esta atividade pertence a outra modalidade e não pode entrar neste programa.' })
        else setState({ phase: 'ready', atividade })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ phase: error.status === 404 ? 'not-found' : 'error', error: error.message })
      })
    return () => controller.abort()
  }, [atividadeId, attempt, programModalidadeId, selectedActivity])

  function finishProgramConfiguration(atividade) {
    const { programDraft, returnTo, draftKey, selectionPath } = programContext
    if (atividade.modalidadeId !== programDraft.modalidadeId || programDraft.atividades.some((item) => item.atividadeId === atividade.id)) return
    const activities = [...programDraft.atividades, {
      ...atividade,
      atividadeId: atividade.id,
      ordem: programDraft.atividades.length + 1,
    }]
    writeProgramDraft(draftKey, { ...programDraft, atividades: activities })
    navigate(returnTo, { replace: true, state: { addedActivityId: atividade.id, selectionSearch: new URL(selectionPath || '/atividades', window.location.origin).search } })
  }

  const { selectionPath, ownerId, studentId, modalityName } = programContext
  const handleBack = () => navigate(selectionPath || '/atividades', { replace: true, state: { ownerId, studentId, returnTo, modalityName } })
  const activity = selectedActivity || state.atividade
  const phase = selectedActivity ? 'ready' : state.phase

  return (
    <main className="configure-activity-page">
      <div className="configure-activity-page__container">
        <PageAppBar title={programContext ? 'Metas da atividade' : 'Configurar atividade'} backTo={programContext ? '/atividades' : returnTo} backLabel={programContext ? 'Voltar à seleção' : 'Voltar para a biblioteca'} onBack={handleBack} />
        {programContext && <section className="configure-activity-context" aria-label="Programa em edição"><span className="configure-activity-context__icon"><Dumbbell size={19} aria-hidden="true" /></span><span className="configure-activity-context__copy"><span>Programa em edição</span><strong>{programContext.programDraft.nome || 'Novo programa'}</strong></span><span className="configure-activity-context__status">Rascunho</span></section>}
        {phase === 'loading' && <div className="empty-state" role="status"><span className="loading-dot" aria-hidden="true" />Carregando atividade...</div>}
        {phase === 'not-found' && <p className="feedback error" role="alert">Atividade não encontrada.</p>}
        {phase === 'error' && <div className="empty-state"><p className="feedback error" role="alert">{state.error}</p><button className="secondary-button compact-button" type="button" onClick={() => { setState({ phase: 'loading' }); setAttempt((value) => value + 1) }}>Tentar novamente</button></div>}
        {phase === 'ready' && (
          <>
            <section className="configuration-heading" aria-label="Atividade selecionada">
              <span className="configuration-heading__media">{activity.midiaUrl ? <ExerciseMedia src={activity.midiaUrl} alt={`Demonstração de ${activity.nome}`} preview className="configuration-heading__media-content" fallback={<Dumbbell size={23} aria-hidden="true" />} /> : <Dumbbell size={23} aria-hidden="true" />}</span>
              <div className="configuration-heading__copy"><h2>{activity.nome}</h2><p>{[modalityName || 'Modalidade do programa', activity.grupoMuscular].filter(Boolean).join(' · ')}</p></div>
              {programContext && <span className="configuration-heading__position">Atividade {programContext.programDraft.atividades.length + 1}</span>}
            </section>
            <CamposAtividade atividade={activity} programContext={programContext} onProgramConfigured={finishProgramConfiguration} />
          </>
        )}
      </div>
    </main>
  )
}

export default function ConfigurarAtividadePage() {
  const { id } = useParams()
  const location = useLocation()
  const programContext = getProgramSelectionContext(location.state, getStoredUser()?.id)
  if (!programContext) return <Navigate to="/biblioteca" replace />
  return <ConfigurarAtividade key={id} atividadeId={id} programContext={programContext} returnTo={programContext.returnTo} />
}
