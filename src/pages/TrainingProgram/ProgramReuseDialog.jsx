import { Link } from 'react-router-dom'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import ModalityIcon from '../../components/ModalityIcon.jsx'
import { useProgramPrescriptions } from '../../hooks/useProgramPrescriptions.js'
import { api } from '../../services/api.js'
import { getApiErrorMessage } from '../../services/authService.js'
import { listarAtividades } from '../../services/atividades.service.js'
import { buscarModelo, buscarModeloOficial, listarModelos, listarModelosOficiais } from '../../services/workoutTemplates.service.js'
import { buscarPrograma, listarProgramas } from '../../services/programas.service.js'
import { METRICAS_ATIVIDADE } from '../../utils/metricas-atividade.js'
import { hasImportDraftContent, inspectImportActivities, prepareProgramImport, projectProgramSource } from './programImport.js'
import { prescriptionSummary } from './programPrescription.js'
import './ProgramReuseDialog.css'

function ReuseDialog({ title, onClose, children, step }) {
  const id = useId()
  const dialog = useRef(null)
  const heading = useRef(null)
  useLayoutEffect(() => {
    const element = dialog.current
    const trigger = document.activeElement
    element.showModal()
    heading.current.focus()
    return () => {
      element.close()
      trigger?.focus({ preventScroll: true })
    }
  }, [])
  useLayoutEffect(() => {
    dialog.current.scrollTop = 0
    heading.current.focus({ preventScroll: true })
  }, [step])

  return <dialog className="program-reuse-dialog" ref={dialog} aria-labelledby={id}
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <header className="program-reuse-header">
      <h2 id={id} ref={heading} tabIndex={-1}>{title}</h2>
      <button className="secondary-button compact-button" type="button" onClick={onClose}>Cancelar</button>
    </header>
    {children}
  </dialog>
}

function useReuseQuery(load, id) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    load(id, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ id, attempt, data }) },
      (error) => { if (!controller.signal.aborted) setState({ id, attempt, error }) },
    )
    return () => controller.abort()
  }, [load, id, attempt])
  return {
    current: state?.id === id && state?.attempt === attempt ? state : null,
    retry: () => setAttempt((value) => value + 1),
  }
}

async function loadDestinations(_id, signal) {
  const { data } = await api.get('/vinculos/alunos', { signal, skipGlobalLoading: true })
  return data
}

export function ProgramReuseDestination({ sourceId, studentId, onClose, onChoose }) {
  const { current, retry } = useReuseQuery(loadDestinations, sourceId)
  const [selection, setSelection] = useState(studentId)
  const students = current?.data ?? []
  const selected = students.find(({ id }) => id === selection)

  return <ReuseDialog title="Escolher aluno de destino" onClose={onClose}>
    {!current && <p role="status">Carregando alunos vinculados…</p>}
    {current?.error && <RequestFailure message={getApiErrorMessage(current.error, 'Não foi possível consultar os alunos.')} retry={retry} />}
    {current?.data && (students.length ? <div className="training-program-field">
      <label htmlFor="program-reuse-student">Aluno de destino</label>
      <select id="program-reuse-student" value={selected?.id ?? ''} onChange={(event) => setSelection(event.target.value)}>
        <option value="" disabled>Escolha um aluno</option>
        {students.map((student) => <option key={student.id} value={student.id}>
          {student.name}{student.id === studentId ? ' (mesmo aluno)' : ''}
        </option>)}
      </select>
    </div> : <p role="status">Nenhum aluno com vínculo ativo disponível.</p>)}
    <button type="button" className="training-program-save" disabled={!selected} onClick={() => onChoose(selected.id)}>Conferir prévia</button>
  </ReuseDialog>
}

function loadPrograms(_id, signal) {
  return listarProgramas(signal)
}

async function loadSource(id, signal) {
  const program = await buscarPrograma(id, signal, { skipGlobalLoading: true })
  return program
}

function loadActivities(_id, signal) {
  return listarAtividades({}, signal, { skipGlobalLoading: true })
}

function RequestFailure({ message, retry }) {
  return <div>
    <p className="feedback error" role="alert">{message}</p>
    <button type="button" className="secondary-button compact-button" onClick={retry}>Tentar novamente</button>
  </div>
}

const sourceLists = { program: loadPrograms, own: listarModelos, official: listarModelosOficiais }
const sourceDetails = { program: loadSource, own: buscarModelo, official: buscarModeloOficial }

export function TemplateCategories({ kind, onChange }) {
  return <div className="program-reuse-categories" role="group" aria-label="Categoria dos modelos">
    <button type="button" className="secondary-button compact-button" aria-pressed={kind === 'official'} onClick={() => onChange('official')}>Modelos DESHI</button>
    <button type="button" className="secondary-button compact-button" aria-pressed={kind === 'own'} onClick={() => onChange('own')}>Meus modelos</button>
  </div>
}

export function ProgramSources({ kind = 'program', professionalId, students = [], enabled, modalityNames, onSelect, manage = false }) {
  const { current, retry } = useReuseQuery(sourceLists[kind], professionalId)
  const [search, setSearch] = useState('')
  const [modality, setModality] = useState('')
  const isProgram = kind === 'program'
  const programs = (current?.data ?? []).filter((item) => !isProgram || item.profissionalId === professionalId)
  const studentNames = new Map(students.map((student) => [student.id, student.name]))
  const modalities = [...new Set(programs.map((program) => program.modalidadeId))]
  const visible = programs.filter((program) => (!modality || program.modalidadeId === modality) &&
    program.nome.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')))

  if (!current) return <p role="status">{isProgram ? 'Carregando seus programas…' : 'Carregando modelos…'}</p>
  if (current.error) return <RequestFailure message={current.error.message} retry={retry} />
  if (!programs.length) return <p role="status">{isProgram ? 'Você ainda não tem programas para reutilizar.' : kind === 'own' ? 'Você ainda não tem modelos particulares.' : 'Nenhum modelo DESHI disponível.'}</p>

  return <>
    <div className="program-reuse-filters">
      <div className="training-program-field">
        <label htmlFor="program-reuse-search">{isProgram ? 'Buscar programa' : 'Buscar modelo'}</label>
        <input id="program-reuse-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <div className="training-program-field">
        <label htmlFor="program-reuse-modality">Filtrar por modalidade</label>
        <select id="program-reuse-modality" value={modality} onChange={(event) => setModality(event.target.value)}>
          <option value="">Todas</option>
          {modalities.map((id) => <option key={id} value={id}>{modalityNames.get(id) || 'Modalidade indisponível'}</option>)}
        </select>
      </div>
    </div>
    {visible.length === 0 ? <p role="status">{isProgram ? 'Nenhum programa encontrado.' : 'Nenhum modelo encontrado.'}</p> :
      <ul className="program-reuse-list">{visible.map((program) => {
        const count = program.quantidadeAtividades ?? program.atividades?.length ?? 0
        return <li key={program.id}>
          <button type="button" className="program-reuse-source" aria-label={'Conferir ' + program.nome} onClick={() => onSelect(program.id)}>
            <ModalityIcon modalityId={program.modalidadeId} size={19} aria-hidden="true" />
            <span><strong>{program.nome}</strong>
              <small>{modalityNames.get(program.modalidadeId) || 'Modalidade indisponível'} · {count} {count === 1 ? 'exercício' : 'exercícios'}{studentNames.has(program.alunoId) ? ' · ' + studentNames.get(program.alunoId) : ''}</small>
              {!enabled.has(program.modalidadeId) && <small>Modalidade desabilitada</small>}
              {!isProgram && program.descricao && <small>{program.descricao}</small>}
            </span>
          </button>
          {manage && kind === 'own' && <Link className="secondary-button compact-button program-reuse-manage" to={'/modelos/' + encodeURIComponent(program.id) + '/editar'} aria-label={'Editar modelo ' + program.nome}>Editar</Link>}
        </li>
      })}</ul>}
  </>
}

const metricLabel = (key) => Object.hasOwn(METRICAS_ATIVIDADE, key) ? METRICAS_ATIVIDADE[key].label : key

function SourcePreview({ program, catalog, draft, enabled, modalityNames, modalitiesLoading, modalityError, retryModalities, studentId, onImport, onConfigure, onChooseDestination, kind, nameLabel = 'Nome do novo programa' }) {
  const source = projectProgramSource(program)
  const rows = inspectImportActivities(source, catalog)
  const { results, retry } = useProgramPrescriptions(rows.filter((row) => !row.problem).map(({ item }) => item))
  const [reuseGoals, setReuseGoals] = useState(kind !== 'official')
  const [name, setName] = useState(program.nome.slice(0, 100))
  const [mode, setMode] = useState('merge')
  const [fillGaps, setFillGaps] = useState(false)
  const [useSourceName, setUseSourceName] = useState(false)
  const [dropExcluded, setDropExcluded] = useState(false)
  const [confirmedReplace, setConfirmedReplace] = useState(false)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])

  const hasDraft = hasImportDraftContent(draft)
  const incompatibleModality = Boolean(draft.modalidadeId && draft.modalidadeId !== source.modalidadeId)
  const modalityEnabled = enabled.has(source.modalidadeId)
  const inspected = inspectImportActivities(source, catalog, results)
  const prepared = prepareProgramImport(source, inspected, results, reuseGoals)
  const waiting = inspected.some(({ item, problem }) => !problem && !results[item.atividadeId])
  const failed = inspected.filter(({ item, problem }) => {
    const definition = results[item.atividadeId]
    return !problem && definition?.error && !definition.missingDefinition
  })
  const canImport = modalityEnabled && !modalitiesLoading && !modalityError && !waiting && !failed.length && prepared.activities.length > 0 &&
    (!prepared.excluded.length || dropExcluded) && (mode === 'replace' ? confirmedReplace : !incompatibleModality) &&
    (hasDraft && mode === 'merge' && !useSourceName && draft.nome.trim() || name.trim())

  async function confirm() {
    if (!canImport || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setError('')
    setChecking(true)
    try {
      if (studentId) {
        const students = await loadDestinations(null, controller.signal)
        if (controller.signal.aborted) return
        if (!students.some(({ id }) => id === studentId)) {
          setError('O aluno de destino está sem vínculo ativo. O rascunho foi mantido.')
          return
        }
      }
      if (!onImport(prepared, { nome: name, mode, fillGaps, useSourceName })) {
        setError('O rascunho ou a modalidade mudou. Confira o destino e tente novamente.')
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(getApiErrorMessage(failure, 'Não foi possível confirmar o vínculo do aluno de destino.'))
    } finally {
      if (!controller.signal.aborted) setChecking(false)
      pending.current = null
    }
  }

  return <div className="program-reuse-preview">
    <header><h3>{source.nome}</h3>
      <p>{modalityNames.get(source.modalidadeId) || 'Modalidade indisponível'} · {source.atividades.length} {source.atividades.length === 1 ? 'exercício' : 'exercícios'}</p>
      {program.descricao && <p>{program.descricao}</p>}
      {kind === 'official' && <p>Use a estrutura como ponto de partida e defina as metas para o aluno.</p>}
    </header>
    {modalitiesLoading && <p role="status">Conferindo modalidades habilitadas…</p>}
    {modalityError && <RequestFailure message={modalityError} retry={retryModalities} />}
    {!modalitiesLoading && !modalityError && !modalityEnabled && <div>
      <p role="alert">Habilite a modalidade da origem para reutilizar este programa.</p>
      {onConfigure && <button type="button" className="secondary-button compact-button" onClick={onConfigure}>Configurar modalidades</button>}
    </div>}
    {!onChooseDestination && <><div className="training-program-field">
      <label htmlFor="program-reuse-name">{nameLabel}</label>
      <input id="program-reuse-name" maxLength={100} value={name} onChange={(event) => { setName(event.target.value); setUseSourceName(true) }} disabled={checking} />
    </div>
    {kind !== 'official' && <div className="training-program-field">
      <label htmlFor="program-reuse-goals">O que reaproveitar</label>
      <select id="program-reuse-goals" value={reuseGoals ? 'goals' : 'structure'} onChange={(event) => setReuseGoals(event.target.value === 'goals')} disabled={checking}>
        <option value="goals">Estrutura e metas compatíveis</option>
        <option value="structure">Somente a estrutura</option>
      </select>
    </div>}</>}
    <p role="status">{waiting ? 'Conferindo as definições de métricas…' : `${prepared.pending} ${prepared.pending === 1 ? 'exercício precisa' : 'exercícios precisam'} de revisão.`}</p>
    <ol className="program-reuse-list program-reuse-preview-items" tabIndex={0} aria-label="Atividades na ordem da origem">
      {inspected.map(({ item, activity, problem }, index) => {
        const planned = !problem && prepared.activities.find((entry) => entry.atividadeId === item.atividadeId)
        const definition = results[item.atividadeId]
        return <li key={item.atividadeId + '-' + index} className="program-reuse-item">
          <span className="program-activity-media">
            <ExerciseMedia src={!problem ? activity?.midiaUrl : undefined} alt={activity?.nome ?? ''} preview className="program-activity-media__content"
              fallback={<ModalityIcon modalityId={source.modalidadeId} size={18} aria-hidden="true" />} />
          </span>
          <div><strong>{index + 1}. {problem && !activity ? 'Exercício indisponível' : activity?.nome}</strong>
            {problem ? <p>{problem}</p> : <>
              <p>{prescriptionSummary(planned) || 'Sem metas a importar'}</p>
              {planned.semMetasNaOrigem && <p>Origem sem prescrição explícita.</p>}
              {definition?.missingDefinition && <p>Defina as métricas no editor.</p>}
              {definition?.error && !definition.missingDefinition && <RequestFailure message={definition.error} retry={() => retry(item.atividadeId)} />}
              {(planned.revisoesImportacao ?? []).map(({ chave, valor, motivo }) => <p key={chave}>{metricLabel(chave)}{valor !== undefined ? ' · ' + valor : ''}{motivo === 'carga' ? ' kg · revisão individual' : ' · valor requer revisão'}</p>)}
            </>}
          </div>
        </li>
      })}
    </ol>
    {!onChooseDestination && prepared.excluded.length > 0 && <label className="program-reuse-check">
      <input type="checkbox" checked={dropExcluded} onChange={(event) => setDropExcluded(event.target.checked)} disabled={checking} />
      Excluir da cópia os {prepared.excluded.length} itens indisponíveis, incompatíveis ou repetidos
    </label>}
    {!onChooseDestination && hasDraft && <div>
      <div className="training-program-field">
        <label htmlFor="program-reuse-merge">Rascunho existente</label>
        <select id="program-reuse-merge" value={mode} onChange={(event) => setMode(event.target.value)} disabled={checking}>
          <option value="merge">Acrescentar atividades compatíveis</option>
          <option value="replace">Substituir o conteúdo</option>
        </select>
      </div>
      {mode === 'merge' && incompatibleModality && <p role="alert">As modalidades são diferentes. Substitua o conteúdo ou cancele para manter o rascunho.</p>}
      {mode === 'merge' && <>
        {reuseGoals && <label className="program-reuse-check"><input type="checkbox" checked={fillGaps} onChange={(event) => setFillGaps(event.target.checked)} disabled={checking} />Preencher lacunas nas atividades já presentes</label>}
        {draft.nome.trim() && <label className="program-reuse-check"><input type="checkbox" checked={useSourceName} onChange={(event) => setUseSourceName(event.target.checked)} disabled={checking} />Usar o nome informado acima</label>}
      </>}
      {mode === 'replace' && <label className="program-reuse-check"><input type="checkbox" checked={confirmedReplace} onChange={(event) => setConfirmedReplace(event.target.checked)} disabled={checking} />Confirmo a substituição do rascunho atual</label>}
    </div>}
    {error && <p className="feedback error" role="alert">{error}</p>}
    {onChooseDestination
      ? <button type="button" className="training-program-save" disabled={!modalityEnabled || modalitiesLoading || Boolean(modalityError) || waiting || Boolean(failed.length) || !prepared.activities.length} onClick={onChooseDestination}>Escolher aluno</button>
      : <button type="button" className="training-program-save" disabled={!canImport || checking} onClick={confirm}>
        {checking ? 'Conferindo vínculo…' : 'Importar para o rascunho'}
      </button>}
  </div>
}

function ProgramSourcePreview({ id, kind, professionalId, ...props }) {
  const detail = useReuseQuery(sourceDetails[kind], id)
  const catalog = useReuseQuery(loadActivities, professionalId)
  const failed = detail.current?.error ? detail : catalog.current?.error ? catalog : null
  if (failed) return <RequestFailure message={failed.current.error.message} retry={failed.retry} />
  if (!detail.current || !catalog.current) return <p role="status">Preparando a prévia…</p>
  if (kind !== 'official' && detail.current.data.profissionalId !== professionalId) return <p role="alert">{kind === 'program' ? 'Programa não encontrado.' : 'Modelo não encontrado.'}</p>

  const allowed = catalog.current.data.filter((activity) => activity.origem === 'PADRAO' || activity.profissionalId === professionalId)
  return <SourcePreview key={id} kind={kind} program={detail.current.data} catalog={allowed} {...props} />
}

const emptyPreviewDraft = { nome: '', modalidadeId: '', atividades: [] }

export default function ProgramReuseDialog({ sourceId, kind = 'program', onKindChange, onSelect, onClose, onConfigure, onChooseDestination, title, draft = emptyPreviewDraft, ...props }) {
  return <ReuseDialog title={title ?? (kind === 'program' ? 'Reutilizar programa' : 'Modelos de treino')} onClose={onClose} step={sourceId}>
    {sourceId ? <>
      {!onChooseDestination && <button type="button" className="secondary-button compact-button" onClick={() => onSelect(null)}>Escolher outra origem</button>}
      <ProgramSourcePreview id={sourceId} kind={kind} draft={draft} {...props} onConfigure={onConfigure} onChooseDestination={onChooseDestination} />
    </> : <>
      {onKindChange && <TemplateCategories kind={kind} onChange={onKindChange} />}
      <ProgramSources key={kind} kind={kind} {...props} onSelect={onSelect} />
    </>}
  </ReuseDialog>
}
