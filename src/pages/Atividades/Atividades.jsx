import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Dumbbell, ListFilter, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import ActivityListItem from '../../components/ActivityListItem.jsx'
import ActivityCopyFeedback from '../../components/ActivityCopyFeedback.jsx'
import PageAppBar from '../../components/PageAppBar.jsx'
import FadeContent from '../../components/FadeContent.jsx'
import Loader from '../../components/kokonutui/loader.jsx'
import { useModalidadesCatalogo } from '../../hooks/useModalidadesCatalogo.js'
import { listarAtividades } from '../../services/atividades.service.js'
import { useActivityFilters } from '../../hooks/useActivityFilters.js'
import ModalidadesEmpty from '../../components/ModalidadesEmpty.jsx'
import { getStoredUser } from '../../services/authService.js'
import { getProgramSelectionContext, readProgramDraft, writeProgramDraft } from '../../services/programDraft.js'
import './Atividades.css'

function pendingActivities(activities, existingIds, modalityId) {
  return [...new Map(activities.filter((activity) =>
    activity.modalidadeId === modalityId && !existingIds.has(activity.atividadeId)
  ).map((activity) => [activity.atividadeId, activity])).values()]
}

export default function AtividadesPage() {
  const catalogo = useModalidadesCatalogo({ includeGlobal: 'when-empty' })
  const location = useLocation()
  const navigate = useNavigate()
  const context = getProgramSelectionContext(location.state, getStoredUser()?.id)
  const programDraft = context?.programDraft
  const returnTo = context?.returnTo
  const editorLabel = context?.isTemplate ? 'modelo' : 'programa'
  const programContext = context ? location.state : null
  const selection = programDraft?.selecao?.modalidadeId === programDraft?.modalidadeId ? programDraft?.selecao : null
  const [chosen, setChosen] = useState(() => selection?.selecionadas ?? [])
  const latestSelection = useRef(chosen)
  const restoreScroll = useRef(selection?.rolagem ?? 0)
  const selectionEnded = Boolean(location.state?.ownerId && !context)
  const returnPath = `${location.pathname}${location.search}`
  const [created] = useState(Boolean(location.state?.atividadeCriada))
  const [personalized] = useState(location.state?.personalizedActivity)
  const [copiedHabits] = useState(location.state?.copiedHabits)
  const filters = useActivityFilters()
  const busca = filters.search
  const grupoMuscular = filters.group
  const nomesModalidades = new Map(catalogo.modalidades.map((item) => [item.id, item.nome]))
  const modalidadeId = programDraft?.modalidadeId || (nomesModalidades.has(filters.modalityId) ? filters.modalityId : '')
  const canSearch = !selectionEnded && !catalogo.loading && !catalogo.error && catalogo.modalidades.length > 0
    && (!programContext || nomesModalidades.has(modalidadeId))
  const [result, setResult] = useState({ key: null, atividades: [], error: '' })
  const [attempt, setAttempt] = useState(0)
  const requestKey = JSON.stringify([busca.trim(), modalidadeId, attempt])
  const loading = canSearch && result.key !== requestKey
  const { error } = result
  const alreadyAdded = new Set(programDraft?.atividades.map((item) => item.atividadeId))
  const pending = pendingActivities(chosen, alreadyAdded, modalidadeId)
  const chosenIds = new Set(pending.map((item) => item.atividadeId))
  const [selectionError, setSelectionError] = useState('')
  const atividades = result.atividades.filter((item) => modalidadeId
    ? item.modalidadeId === modalidadeId : nomesModalidades.has(item.modalidadeId))
  const clearFilters = () => filters.update({ busca: '', grupo: '', modalidadeId: programContext ? modalidadeId : '' })
  const normalizarGrupo = (valor = '') => valor.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const gruposMusculares = [...new Map(atividades
    .map((atividade) => atividade.grupoMuscular?.trim())
    .filter(Boolean)
    .map((grupo) => [normalizarGrupo(grupo), grupo])).values()]
    .sort((first, second) => first[1].localeCompare(second[1], 'pt-BR'))
  const atividadesVisiveis = grupoMuscular
    ? atividades.filter((atividade) => normalizarGrupo(atividade.grupoMuscular) === normalizarGrupo(grupoMuscular))
    : atividades
  const nomeGrupo = (grupo) => ({
    abdomen: 'Abdômen', biceps: 'Bíceps', gluteos: 'Glúteos', triceps: 'Tríceps',
  })[normalizarGrupo(grupo)] || grupo

  useEffect(() => {
    if (location.state?.atividadeCriada) {
      navigate(returnPath, { replace: true, state: null })
    }
  }, [location.state, navigate, returnPath])

  useEffect(() => {
    if (!canSearch) return undefined
    const controller = new AbortController()
    // Cleanup cancels both the debounce and any request for previous filters.
    const timeout = setTimeout(() => {
      listarAtividades({ busca, modalidadeId }, controller.signal, { skipGlobalLoading: true })
        .then((data) => {
          if (!controller.signal.aborted) setResult({ key: requestKey, atividades: data, error: '' })
        })
        .catch((failure) => {
          if (!controller.signal.aborted) setResult({ key: requestKey, atividades: [], error: failure.message })
        })
    }, busca.trim() ? 300 : 0)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [busca, modalidadeId, requestKey, canSearch])

  useLayoutEffect(() => {
    if (loading || !canSearch || !restoreScroll.current) return
    window.scrollTo(0, restoreScroll.current)
    restoreScroll.current = 0
  }, [loading, canSearch])

  function storeSelection(next, confirm = false) {
    const current = readProgramDraft(context.draftKey)
    if (!current || current.modalidadeId !== modalidadeId) return null
    const existingIds = new Set(current.atividades.map((activity) => activity.atividadeId))
    const available = pendingActivities(next, existingIds, modalidadeId)
    const draft = { ...current, selecao: {
      modalidadeId, filtros: location.search, rolagem: window.scrollY,
      selecionadas: confirm ? [] : available,
    } }
    if (confirm) {
      draft.atividades = [...current.atividades, ...available.map((activity, index) => ({
        ...activity, ordem: current.atividades.length + index + 1, revisar: true,
      }))]
    }
    writeProgramDraft(context.draftKey, draft)
    return available.length
  }

  function toggleActivity(activity) {
    const current = latestSelection.current
    const next = current.some((item) => item.atividadeId === activity.id)
      ? current.filter((item) => item.atividadeId !== activity.id)
      : [...current, { atividadeId: activity.id, nome: activity.nome, midiaUrl: activity.midiaUrl, modalidadeId: activity.modalidadeId }]
    if (storeSelection(next) === null) {
      setSelectionError(`O rascunho foi alterado. Volte ao ${editorLabel} para continuar.`)
      return
    }
    latestSelection.current = next
    setChosen(next)
    setSelectionError('')
  }

  function returnToProgram() {
    storeSelection(latestSelection.current)
    navigate(returnTo, { replace: true, state: { editorScroll: location.state.editorScroll } })
  }

  function confirmSelection() {
    if (!canSearch || !pending.length) return
    const addedActivityCount = storeSelection(latestSelection.current, true)
    if (!addedActivityCount) {
      setSelectionError(`Nenhum exercício novo foi adicionado. Volte ao ${editorLabel} para conferir a seleção.`)
      return
    }
    navigate(returnTo, { replace: true, state: { addedActivityCount, editorScroll: location.state.editorScroll, focusExercises: true } })
  }

  const emptyMessage = grupoMuscular
    ? `Nenhuma atividade encontrada para o grupo ${nomeGrupo(grupoMuscular)} com os filtros selecionados.`
    : busca.trim() && modalidadeId
    ? 'Nenhuma atividade encontrada para esta busca nesta modalidade.'
    : busca.trim()
      ? 'Nenhuma atividade encontrada para esta busca.'
      : modalidadeId
        ? 'Nenhuma atividade disponível nesta modalidade.'
        : 'Nenhuma atividade disponível na biblioteca.'

  return (
    <div className="activities-page-shell">
      <main className={`activities-main${programContext ? ' is-program-picker' : ''}`}>
        {programContext ? <PageAppBar title="Adicionar exercícios" backTo={returnTo} backLabel={'Voltar ao ' + editorLabel} onBack={returnToProgram} /> : <div className="activities-heading">
          <div>
            <span className="eyebrow">Biblioteca de atividades</span>
            <h1>Exercícios para sua prática</h1>
          </div>
          {canSearch && <Link className="secondary-button compact-button" to="/atividades/nova" state={{ returnTo: returnPath }}><Plus size={16} /> Nova atividade</Link>}
        </div>}
        {programContext && <>
          <section className="activity-program-context" aria-label="Programa em edição">
            <span className="activity-program-context__icon"><Dumbbell size={19} aria-hidden="true" /></span>
            <div className="activity-program-context__copy"><span>{context?.isTemplate ? 'Modelo' : 'Programa'}</span><strong>{programDraft.nome || 'Novo ' + editorLabel}</strong></div>

          </section>
        </>}
        {created && <p className="feedback success" role="status">Atividade criada com sucesso.</p>}
        {personalized && <div className="activity-personalized-notice">
          <p className="feedback success" role="status">{personalized.nome} foi criado na sua biblioteca.</p>
          <ActivityCopyFeedback result={copiedHabits} />
        </div>}
        {canSearch && <>
        <div className="activity-search field">
          <label className="visually-hidden" htmlFor="activity-search">Buscar atividade</label>
          <Search size={19} aria-hidden="true" />
          <input id="activity-search" type="search" placeholder="Buscar exercício" value={busca} onChange={(event) => filters.update({ busca: event.target.value })} />
          {busca && <button type="button" className="search-clear" aria-label="Limpar busca" onClick={() => filters.update({ busca: '' })}><X size={16} /></button>}
        </div>
        <div className="activity-filter-bar">
        {!programContext && <div className="activity-filters" role="group" aria-label="Filtrar por modalidade">
          <span className="activity-filter-bar__label"><SlidersHorizontal size={15} aria-hidden="true" />Modalidade</span>
          <button type="button" className="activity-chip" aria-pressed={!modalidadeId} onClick={() => filters.update({ modalidadeId: '', grupo: '' })}><span className="activity-chip-label">Todos</span></button>
          {catalogo.modalidades.map((item) => (
            <button key={item.id} type="button" className="activity-chip" aria-pressed={modalidadeId === item.id} onClick={() => filters.update({ modalidadeId: item.id, grupo: '' })}><span className="activity-chip-label">{item.nome}</span></button>
          ))}
        </div>}
        {programContext && <span className="activity-locked-modality"><Dumbbell size={14} />{catalogo.modalidades.find((item) => item.id === modalidadeId)?.nome || 'Modalidade do programa'}</span>}
        {(gruposMusculares.length > 0 || grupoMuscular) && <div className="activity-category-filter">
          <label htmlFor="activity-group-filter"><ListFilter size={15} aria-hidden="true" />Grupo muscular</label>
          <select id="activity-group-filter" value={grupoMuscular} onChange={(event) => filters.update({ grupo: event.target.value })} disabled={loading || gruposMusculares.length === 0}>
            <option value="">Todos os grupos</option>
            {gruposMusculares.map((grupo) => <option key={normalizarGrupo(grupo)} value={grupo}>{nomeGrupo(grupo)}</option>)}
          </select>
        </div>}
        </div>
        <section className="activity-results" aria-label="Lista de atividades" aria-busy={loading}>
          {!loading && !error && <div className="activity-results__heading"><span>{atividadesVisiveis.length} {atividadesVisiveis.length === 1 ? 'exercício encontrado' : 'exercícios encontrados'}</span>{grupoMuscular && <button type="button" onClick={() => filters.update({ grupo: '' })}>Limpar grupo <X size={14} /></button>}</div>}
          {loading ? (
            <div className="activity-search-loading"><Loader size="sm" title={busca.trim() ? 'Buscando exercícios' : 'Carregando exercícios'} subtitle={busca.trim() ? 'Atualizando resultados' : 'Preparando o catálogo'} /></div>
          ) : error ? (
            <div className="empty-state">
              <p className="feedback error" role="alert">{error}</p>
              <button className="secondary-button compact-button" type="button" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button>
            </div>
          ) : atividadesVisiveis.length === 0 ? (
            <div className="empty-state">
              <p role="status">{emptyMessage}</p>
              {busca.trim() || (!programContext && modalidadeId) || grupoMuscular ? (
                <button className="secondary-button compact-button" type="button" onClick={clearFilters}>Limpar filtros</button>
              ) : (
              programContext
                  ? <button className="secondary-button compact-button" type="button" onClick={returnToProgram}>Voltar ao {editorLabel}</button>
                  : <Link className="secondary-button compact-button" to="/atividades/nova" state={{ returnTo: returnPath }}>Criar atividade</Link>
              )}
            </div>
          ) : (
            <FadeContent className="activity-results__enter" trigger="mount" duration={0.38} effect="focus" blur={3}>
              <ul className="activity-list">
                {atividadesVisiveis.map((atividade, index) => (
                  <ActivityListItem key={atividade.id} atividade={atividade} modalidade={nomesModalidades.get(atividade.modalidadeId) ?? (catalogo.loading ? 'Carregando modalidade...' : 'Modalidade indisponível')} onToggle={programContext ? toggleActivity : undefined} onInspect={programContext ? () => storeSelection(latestSelection.current) : undefined} selected={chosenIds.has(atividade.id)} alreadyAdded={alreadyAdded.has(atividade.id)} returnTo={returnPath} returnState={programContext} canPersonalize={atividade.origem === 'PADRAO'} style={{ '--activity-index': index }} />
                ))}
              </ul>
            </FadeContent>
          )}
        </section>
        {programContext && <div className="activity-selection-footer">
          <div className="activity-selection-totals" role="status">
            <span>Já adicionados: <strong>{alreadyAdded.size}</strong></span>
            <span>Novos selecionados: <strong>{pending.length}</strong></span>
            <span>Total após adicionar: <strong>{alreadyAdded.size + pending.length}</strong></span>
          </div>
          {selectionError && <p className="feedback error" role="alert">{selectionError}</p>}
          {personalized?.modalidadeId === modalidadeId && !alreadyAdded.has(personalized.id) && <button type="button" className="secondary-button compact-button activity-choose-copy"
            aria-pressed={chosenIds.has(personalized.id)} onClick={() => toggleActivity(personalized)}>
            {chosenIds.has(personalized.id) ? 'Desmarcar versão personalizada' : 'Selecionar versão personalizada'}
          </button>}
          <button className="activity-selection-confirm" type="button" onClick={confirmSelection} disabled={!pending.length}>
            {pending.length ? `Adicionar ${pending.length} ${pending.length === 1 ? 'exercício' : 'exercícios'}` : 'Adicionar exercícios'}
          </button>
        </div>}
        </>}
        {catalogo.loading ? <p className="catalog-status" role="status">Carregando modalidades...</p> : catalogo.error ? (
          <div className="catalog-error">
            <p className="feedback error" role="alert">Não foi possível carregar as modalidades. {catalogo.error}</p>
            <button className="secondary-button compact-button" type="button" onClick={catalogo.retry}>Recarregar modalidades</button>
          </div>
        ) : selectionEnded ? <div className="empty-state">
            <p role="status">Volte ao editor para retomar a seleção de atividades.</p>
            <Link className="secondary-button compact-button" to="/alunos">Ir para alunos</Link>
          </div>
          : programContext && !canSearch ? <p className="feedback" role="status">A modalidade do programa precisa estar habilitada. Volte ao editor para configurar.</p>
          : !catalogo.modalidades.length ? <ModalidadesEmpty global={catalogo.global} returnTo={returnPath} /> : null}
        {!programContext && <Link className="app-navigation-row" to="/modalidades"><span>Minhas modalidades</span><span className="navigation-chevron" aria-hidden="true">›</span></Link>}
      </main>
    </div>
  )
}
