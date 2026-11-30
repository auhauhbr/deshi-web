import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Dumbbell } from 'lucide-react'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import PageAppBar from '../../components/PageAppBar.jsx'
import { listarAtividades, personalizarAtividade } from '../../services/atividades.service.js'
import { buscarPrescricaoAtividade } from '../../services/configuracoes-atividades.service.js'
import { useModalidadesCatalogo } from '../../hooks/useModalidadesCatalogo.js'
import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE, validarValoresAtividade } from '../../utils/metricas-atividade.js'
import ActivityFieldOptions from '../ConfigurarAtividade/ActivityFieldOptions.jsx'
import DefinirInformacoes from '../ConfigurarAtividade/DefinirInformacoes.jsx'
import '../ConfigurarAtividade/ConfigurarAtividade.css'
import '../NovaAtividade/NovaAtividade.css'
import './PersonalizarAtividade.css'

const labelFor = (key) => METRICAS_ATIVIDADE[key]?.label ?? key
const unitFor = (key) => UNIDADES_ATIVIDADE[METRICAS_ATIVIDADE[key]?.unidade] ?? ''

function revisarMetas(campos, sugestao) {
  const { valores } = validarValoresAtividade(campos, sugestao)
  return {
    omitidas: Object.keys(sugestao).filter((key) => !Object.hasOwn(valores, key)),
    pendentes: campos.filter((campo) => campo.obrigatorio && !Object.hasOwn(valores, campo.chave)).map((campo) => campo.chave),
  }
}

function FormularioPersonalizacao({ initial, definicao, modalidade, onSave }) {
  const pending = useRef(null)
  const operation = useRef(null)
  const [nome, setNome] = useState(initial.nome)
  const [descricao, setDescricao] = useState(initial.descricao ?? '')
  const [grupo, setGrupo] = useState(initial.grupoMuscular ?? '')
  const [mediaMode, setMediaMode] = useState('keep')
  const [mediaUrl, setMediaUrl] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [campos, setCampos] = useState(definicao.campos)
  const [reuse, setReuse] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { sugestao } = definicao
  const sourceMedia = definicao.midiaUrl ?? initial.midiaUrl
  const preview = mediaMode === 'keep' ? sourceMedia : mediaMode === 'replace' ? previewUrl : ''
  const review = sugestao && revisarMetas(campos, sugestao)
  const hasCommonGroup = modalidade === 'Musculação' || Boolean(initial.grupoMuscular)
  const metricsChanged = campos !== definicao.campos

  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => {
    const update = setTimeout(() => setPreviewUrl(/^https?:\/\//i.test(mediaUrl.trim()) ? mediaUrl.trim() : ''), 300)
    return () => clearTimeout(update)
  }, [mediaUrl])

  async function submit(event) {
    event.preventDefault()
    if (pending.current) return
    if (!campos.length) {
      setError('Escolha pelo menos uma métrica para a versão personalizada.')
      return
    }

    const body = {
      nome: nome.trim(), descricao: descricao.trim(),
      ...(hasCommonGroup && { grupoMuscular: grupo.trim() || null }),
      ...(mediaMode === 'remove' && { midiaUrl: null }),
      ...(mediaMode === 'replace' && { midiaUrl: mediaUrl.trim() }),
      ...(metricsChanged && { campos }),
      ...(reuse && { reaproveitarMetas: true }),
    }
    const fingerprint = JSON.stringify(body)
    if (operation.current?.fingerprint !== fingerprint) operation.current = { fingerprint, id: crypto.randomUUID() }
    const controller = new AbortController()
    pending.current = controller
    setError('')
    setSaving(true)
    try {
      const result = await personalizarAtividade(initial.id, { ...body, operacaoId: operation.current.id }, controller.signal)
      if (!controller.signal.aborted) onSave(result)
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message)
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  return <form className="new-activity-form activity-customization-form" onSubmit={submit} aria-busy={saving}>
    <div className="new-activity-layout">
      <div className="new-activity-fields">
        <div className="field new-activity-field">
          <label htmlFor="personalized-name">Nome</label>
          <input id="personalized-name" value={nome} onChange={(event) => setNome(event.target.value)} disabled={saving} required pattern=".*\S.*" />
        </div>
        <div className="field new-activity-field new-activity-field--wide">
          <label htmlFor="personalized-description">Instruções</label>
          <textarea id="personalized-description" value={descricao} onChange={(event) => setDescricao(event.target.value)} disabled={saving} rows={3} />
        </div>
        <details className="activity-customization-advanced new-activity-field--wide">
          <summary>Classificação, mídia e métricas</summary>
          {hasCommonGroup && <div className="field">
            <label htmlFor="personalized-group">Grupo muscular</label>
            <input id="personalized-group" value={grupo} onChange={(event) => setGrupo(event.target.value)} disabled={saving} />
          </div>}
          <div className="field">
            <label htmlFor="personalized-media-mode">Demonstração</label>
            <select id="personalized-media-mode" value={mediaMode} onChange={(event) => setMediaMode(event.target.value)} disabled={saving}>
              <option value="keep">{sourceMedia ? 'Manter a demonstração existente' : 'Manter sem demonstração'}</option>
              {sourceMedia && <option value="remove">Remover demonstração</option>}
              <option value="replace">Usar outro link de mídia</option>
            </select>
          </div>
          {mediaMode === 'replace' && <div className="field">
            <label htmlFor="personalized-media-url">Link de imagem, GIF ou vídeo</label>
            <input id="personalized-media-url" type="url" pattern="https?://.+" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} required disabled={saving} />
          </div>}
          <ActivityFieldOptions campos={campos} original={definicao.campos} onChange={setCampos} disabled={saving} />
        </details>
      </div>
      <aside className="new-activity-preview" aria-labelledby="personalization-preview-title">
        <div className="new-activity-preview__heading"><h3 id="personalization-preview-title">Demonstração</h3></div>
        <div className="new-activity-preview__frame">
          {preview ? <ExerciseMedia key={preview} src={preview} controls className="new-activity-preview__media activity-customization-media"
            alt={'Demonstração de ' + initial.nome} fallback={<p className="new-activity-preview__empty">Não foi possível reproduzir esta mídia.</p>} />
            : <p className="new-activity-preview__empty"><Dumbbell aria-hidden="true" /> Sem demonstração cadastrada.</p>}
        </div>
      </aside>
    </div>
    <section className="activity-customization-assignments" aria-labelledby="copied-metrics">
      <h3 id="copied-metrics">Métricas da versão</h3>
      <p>{campos.map(({ chave }) => labelFor(chave)).join(' · ') || 'Nenhuma métrica selecionada.'}</p>
      {sugestao && Object.keys(sugestao).length > 0 && <div className="activity-customization-habit">
        <label><input type="checkbox" checked={reuse} onChange={(event) => setReuse(event.target.checked)} disabled={saving} /> Reaproveitar minhas metas habituais</label>
        <p>{Object.entries(sugestao).map(([key, value]) => `${labelFor(key)}: ${value} ${unitFor(key)}`).join(' · ')}</p>
        {reuse && review.omitidas.length > 0 && <p role="status">Valores incompatíveis: {review.omitidas.map(labelFor).join(', ')}.</p>}
        {reuse && review.pendentes.length > 0 && <p role="status">As metas habituais só podem ser copiadas se todas as métricas obrigatórias tiverem valores compatíveis. Revise {review.pendentes.map(labelFor).join(', ')}.</p>}
      </div>}
    </section>
    {error && <p role="alert" className="feedback error">{error}</p>}
    <button type="submit" className="primary-button new-activity-submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar versão personalizada'}</button>
  </form>
}

export default function PersonalizarAtividadePage() {
  const { id } = useParams()
  const { state, pathname } = useLocation()
  const navigate = useNavigate()
  const catalog = useModalidadesCatalogo({ includeGlobal: 'when-empty' })
  const navigationActivity = state?.atividade?.id === id ? state.atividade : null
  const returnTo = state?.returnTo ?? '/biblioteca'
  const [loaded, setLoaded] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const current = loaded?.id === id && loaded?.attempt === attempt ? loaded : null

  useEffect(() => {
    const controller = new AbortController()
    const found = navigationActivity ? Promise.resolve(navigationActivity) :
      listarAtividades({}, controller.signal, { skipGlobalLoading: true }).then((items) => items.find((item) => item.id === id))
    async function load() {
      let activity
      try {
        activity = await found
        if (!activity) throw new Error('Este exercício não está disponível na sua biblioteca.')
        const definition = await buscarPrescricaoAtividade(id, controller.signal)
        if (!controller.signal.aborted) setLoaded({ id, attempt, activity, definition })
      } catch (failure) {
        if (!controller.signal.aborted) setLoaded({ id, attempt, activity, failure })
      }
    }
    void load()
    return () => controller.abort()
  }, [id, attempt, navigationActivity])

  function back() {
    navigate(state?.cancelTo ?? returnTo, { replace: true, state: state?.cancelState ?? state?.returnState })
  }

  const modality = catalog.modalidades.find((item) => item.id === current?.activity?.modalidadeId)
  const retry = () => setAttempt((value) => value + 1)
  return <main className="new-activity-page">
    <div className="new-activity-page__container">
      <PageAppBar title="Personalizar exercício" backTo={state?.cancelTo ?? returnTo} onBack={back} backLabel="Voltar" />
      {!current || catalog.loading ? <p role="status">Carregando exercício…</p>
        : current.failure?.status === 409 && current.activity?.origem === 'PERSONALIZADA' && modality ? <>
          <p role="status">Defina as métricas da atividade original para criar uma versão.</p>
          <DefinirInformacoes atividadeId={id} onDefined={retry} />
        </> : catalog.error || current.failure ? <div className="empty-state">
          <p className="feedback error" role="alert">{catalog.error || current.failure.message}</p>
          {current.failure?.status === 409 && <p>Defina as métricas da atividade original antes de criar uma versão.</p>}
          <button className="secondary-button compact-button" type="button" onClick={catalog.error ? catalog.retry : retry}>Tentar novamente</button>
        </div> : !modality ? <div className="empty-state">
          <p role="alert">Habilite a modalidade do exercício antes de personalizá-lo.</p>
          <Link className="secondary-button compact-button" to="/modalidades" state={{ returnTo: pathname, returnState: state }}>Minhas modalidades</Link>
        </div>
          : <>
            <header className="new-activity-intro"><p>Exercício original · {modality.nome}</p><h2>{current.activity.nome}</h2></header>
            <FormularioPersonalizacao key={id} initial={current.activity} definicao={current.definition} modalidade={modality.nome}
              onSave={({ atividade, metasHabituais }) => navigate(returnTo, {
                replace: true, state: { ...state?.returnState, personalizedActivity: atividade, copiedHabits: metasHabituais },
              })} />
          </>}
    </div>
  </main>
}
