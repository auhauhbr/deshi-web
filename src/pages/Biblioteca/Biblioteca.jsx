import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, Dumbbell, ListFilter, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import ActivityListItem from '../../components/ActivityListItem.jsx'
import ActivityCopyFeedback from '../../components/ActivityCopyFeedback.jsx'
import Loader from '../../components/kokonutui/loader.jsx'
import { listarAtividades } from '../../services/atividades.service.js'
import { useModalidadesCatalogo } from '../../hooks/useModalidadesCatalogo.js'
import { useActivityFilters } from '../../hooks/useActivityFilters.js'
import ModalidadesEmpty from '../../components/ModalidadesEmpty.jsx'
import '../Atividades/Atividades.css'
import './Biblioteca.css'

function normalizeGroup(value = '') {
  return value.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function labelGroup(group) {
  return ({ abdomen: 'Abdômen', biceps: 'Bíceps', gluteos: 'Glúteos', triceps: 'Tríceps' })[normalizeGroup(group)] || group
}

export default function BibliotecaPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const modalities = useModalidadesCatalogo({ includeGlobal: 'when-empty' })
  const filters = useActivityFilters()
  const search = filters.search
  const modalityId = modalities.modalidades.some((item) => item.id === filters.modalityId) ? filters.modalityId : ''
  const muscleGroup = filters.group
  const onlyMine = filters.onlyMine
  const onlyStandard = !onlyMine && filters.onlyStandard
  const canSearch = !modalities.loading && !modalities.error && modalities.modalidades.length > 0
  const returnTo = `${location.pathname}${location.search}`
  const [activities, setActivities] = useState({ key: null, data: [], error: '' })
  const [attempt, setAttempt] = useState(0)
  const [created] = useState(Boolean(location.state?.atividadeCriada))
  const [personalized] = useState(location.state?.personalizedActivity)
  const [copiedHabits] = useState(location.state?.copiedHabits)
  const requestKey = JSON.stringify([search.trim(), modalityId, attempt])
  const loading = canSearch && activities.key !== requestKey

  useEffect(() => {
    if (!canSearch) return undefined
    const controller = new AbortController()
    const timer = setTimeout(() => {
      listarAtividades({ busca: search, modalidadeId: modalityId }, controller.signal, { skipGlobalLoading: true })
        .then((data) => {
          if (!controller.signal.aborted) setActivities({ key: requestKey, data, error: '' })
        })
        .catch((error) => {
          if (!controller.signal.aborted) setActivities({ key: requestKey, data: [], error: error.message })
        })
    }, search.trim() ? 250 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [search, modalityId, requestKey, canSearch])

  useEffect(() => {
    if (location.state?.atividadeCriada || location.state?.personalizedActivity) {
      navigate(returnTo, { replace: true, state: null })
    }
  }, [location.state, navigate, returnTo])

  const modalityNames = useMemo(() => new Map(modalities.modalidades.map((item) => [item.id, item.nome])), [modalities.modalidades])
  const availableActivities = useMemo(() => {
    const modalityIds = new Set(modalities.modalidades.map((item) => item.id))
    return activities.data.filter((item) => modalityIds.has(item.modalidadeId))
  }, [activities.data, modalities.modalidades])
  const muscleGroups = useMemo(() => [...new Map(availableActivities
    .map((item) => item.grupoMuscular?.trim())
    .filter(Boolean)
    .map((group) => [normalizeGroup(group), group])).values()]
    .sort((first, second) => first.localeCompare(second, 'pt-BR')), [availableActivities])
  const visibleActivities = useMemo(() => availableActivities
    .filter((item) => (!onlyMine || item.origem === 'PERSONALIZADA') && (!onlyStandard || item.origem === 'PADRAO') && (!muscleGroup || normalizeGroup(item.grupoMuscular) === normalizeGroup(muscleGroup))), [availableActivities, muscleGroup, onlyMine, onlyStandard])
  const mineCount = useMemo(() => availableActivities.filter((item) => item.origem === 'PERSONALIZADA').length, [availableActivities])
  const hasSearchFilters = Boolean(search.trim() || muscleGroup)
  const activeFilters = Boolean(hasSearchFilters || modalityId || onlyMine || onlyStandard)
  const clearFilters = () => filters.update({ busca: '', modalidadeId: '', grupo: '', minhas: '', origem: '' })
  const emptyTitle = hasSearchFilters ? 'Nenhum exercício encontrado' : onlyMine ? 'Você ainda não criou atividades' : onlyStandard ? 'Nenhuma atividade do catálogo nesta seleção' : modalityId ? 'Nenhum exercício cadastrado nesta modalidade' : 'Nenhum exercício cadastrado nas suas modalidades'

  return (
    <div className="activities-page-shell library-page-shell">
      <main className="activities-main library-main">
        <header className="library-heading">
          <div>
            <h1>Biblioteca de atividades</h1>
            <p>Exercícios disponíveis para as modalidades que você ensina.</p>
            <Link className="secondary-button compact-button" to="/modelos">Modelos de treino</Link>
          </div>
          {canSearch && <Link className="library-create-button" to="/atividades/nova" state={{ returnTo }}>
            <Plus size={18} aria-hidden="true" /> Criar atividade
          </Link>}
        </header>

        {created && <p className="feedback success library-created" role="status"><Check size={17} aria-hidden="true" />Atividade criada e adicionada à sua biblioteca.</p>}
        {personalized && <p className="feedback success library-created" role="status">
          Atividade personalizada criada. <Link to={`/biblioteca/atividades/${encodeURIComponent(personalized.id)}`} state={{ returnTo, atividade: personalized }}>Ver {personalized.nome}</Link>
        </p>}
        <ActivityCopyFeedback result={copiedHabits} />

        {canSearch && <section className="library-explorer" aria-label="Buscar e filtrar atividades">
          <div className="activity-search field library-search">
            <label className="visually-hidden" htmlFor="library-search">Buscar atividade</label>
            <Search size={19} aria-hidden="true" />
            <input id="library-search" type="search" placeholder="Buscar por exercício..." value={search} onChange={(event) => filters.update({ busca: event.target.value })} />
            {search && <button type="button" className="search-clear" aria-label="Limpar busca" onClick={() => filters.update({ busca: '' })}><X size={16} /></button>}
          </div>

          <div className="library-filter-heading"><span><SlidersHorizontal size={15} aria-hidden="true" />Filtros</span>{activeFilters && <button type="button" onClick={clearFilters}>Limpar filtros <X size={14} aria-hidden="true" /></button>}</div>
          <div className="library-controls">
            <div className="library-modality-block">
              <span className="library-control-label">Modalidade</span>
              <div className="activity-filters library-modality-filters" role="group" aria-label="Filtrar por modalidade">
                <button type="button" className="activity-chip" aria-pressed={!modalityId} onClick={() => filters.update({ modalidadeId: '', grupo: '' })}>Todas</button>
                {modalities.modalidades.map((modality) => (
                  <button key={modality.id} type="button" className="activity-chip" aria-pressed={modalityId === modality.id} onClick={() => filters.update({ modalidadeId: modality.id, grupo: '' })}>{modality.nome}</button>
                ))}
              </div>
            </div>
            <div className="library-refinements">
              <div className="library-group-filter">
                <label htmlFor="library-group-filter"><ListFilter size={15} aria-hidden="true" />Grupo muscular</label>
                <select id="library-group-filter" value={muscleGroup} onChange={(event) => filters.update({ grupo: event.target.value })} disabled={loading || muscleGroups.length === 0}>
                  <option value="">Todos</option>
                  {muscleGroups.map((group) => <option key={normalizeGroup(group)} value={group}>{labelGroup(group)}</option>)}
                </select>
              </div>
              <div className="activity-filters library-origin-filters" role="group" aria-label="Origem da atividade">
                <button type="button" className="activity-chip" aria-pressed={!onlyMine && !onlyStandard} onClick={() => filters.update({ minhas: '', origem: '' })}>Todas as origens</button>
                <button type="button" className="activity-chip" aria-pressed={onlyStandard} onClick={() => filters.update({ minhas: '', origem: 'padrao' })}>Catálogo padrão</button>
                <button type="button" className="activity-chip" aria-pressed={onlyMine} onClick={() => filters.update({ minhas: '1', origem: '' })}>Minhas atividades <span aria-hidden="true">({mineCount})</span></button>
              </div>
            </div>
          </div>
        </section>}

        {modalities.loading && <p className="catalog-status library-status" role="status">Carregando suas modalidades...</p>}
        {modalities.error && <div className="empty-state"><p className="feedback error" role="alert">Não foi possível carregar suas modalidades. {modalities.error}</p><button className="secondary-button compact-button" type="button" onClick={modalities.retry}>Tentar novamente</button></div>}
        {!modalities.loading && !modalities.error && modalities.modalidades.length === 0 && (
          <div className="library-empty-state library-empty-state--setup">
            <span className="library-empty-icon" aria-hidden="true"><Dumbbell size={20} /></span>
            <ModalidadesEmpty global={modalities.global} returnTo={returnTo} />
          </div>
        )}
        {canSearch && (
          <section className="library-results" aria-label="Exercícios disponíveis" aria-busy={loading}>
            <div className="library-results-heading"><div><h2>{onlyMine ? 'Minhas atividades' : 'Exercícios'}</h2><p>{onlyMine ? 'Atividades personalizadas por você.' : 'Abra um exercício para ver execução e detalhes.'}</p></div><span>{loading ? '…' : visibleActivities.length}</span></div>
            {loading ? <div className="library-search-loading"><Loader size="sm" title={search.trim() ? 'Buscando exercícios' : 'Carregando biblioteca'} subtitle="Atualizando resultados" /></div>
              : activities.error ? <div className="empty-state"><p className="feedback error" role="alert">{activities.error}</p><button className="secondary-button compact-button" type="button" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button></div>
                : visibleActivities.length ? <ul className="activity-list library-activity-list">{visibleActivities.map((atividade) => <ActivityListItem key={atividade.id} atividade={atividade} modalidade={modalityNames.get(atividade.modalidadeId) || 'Modalidade'} returnTo={returnTo} detailPath={`/biblioteca/atividades/${encodeURIComponent(atividade.id)}`} showDetailsLabel canPersonalize={atividade.origem === 'PADRAO'} />)}</ul>
                  : <div className="library-empty-state">
                      <h2>{emptyTitle}</h2>
                      {hasSearchFilters || onlyStandard ? <button className="secondary-button compact-button" type="button" onClick={clearFilters}>Limpar filtros</button>
                        : <Link className="secondary-button compact-button" to="/atividades/nova" state={{ returnTo }}>Criar atividade <span aria-hidden="true">→</span></Link>}
                    </div>}
          </section>
        )}
      </main>
    </div>
  )
}
