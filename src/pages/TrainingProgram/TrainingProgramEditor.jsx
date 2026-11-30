import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, UserRound } from 'lucide-react'
import SwipeDeleteCard from '../../components/SwipeDeleteCard.jsx'
import ExerciseMedia from '../../components/ExerciseMedia.jsx'
import ModalityIcon from '../../components/ModalityIcon.jsx'
import { useProgramPrescriptions } from '../../hooks/useProgramPrescriptions.js'
import ProgramPrescription from './ProgramPrescription.jsx'
import ProgramReuseDialog, { ProgramReuseDestination } from './ProgramReuseDialog.jsx'
import { applyProgramImport, importedValueIsValid } from './programImport.js'
import QuickPrescription from './QuickPrescription.jsx'
import { prescriptionInputs, prescriptionSummary, prescriptionUndo, restorePrescriptionInputs, retiredPrescriptionKeys, reviewPrescription, suggestionInputs } from './programPrescription.js'
import { Toaster, usePromiseToast } from '../../components/kokonutui/promise-toast.jsx'
import { api } from '../../services/api.js'
import { getApiErrorMessage, getStoredUser } from '../../services/authService.js'
import { validarValoresAtividade } from '../../utils/metricas-atividade.js'
import { useModalidadesCatalogo } from '../../hooks/useModalidadesCatalogo.js'
import ModalidadesSelection from '../Modalidades/ModalidadesSelection.jsx'
import { clearProgramDraft, programDraftKey, readProgramDraft, templateDraftKey, writeProgramDraft } from '../../services/programDraft.js'
import { arquivarModelo, atualizarModelo, buscarModelo, criarModelo } from '../../services/workoutTemplates.service.js'
import { atualizarPrograma, buscarPrograma, criarPrograma, listarProgramas } from '../../services/programas.service.js'
import './TrainingProgramEditor.css'

const EMPTY_DRAFT = (studentId) => ({ nome: '', iconeUrl: '', alunoId: studentId, modalidadeId: '', atividades: [] })

function TrainingProgramEditorPage({ isTemplate = false }) {
  const { studentId, programId, templateId } = useParams()
  const professionalId = getStoredUser()?.id
  const draftKey = isTemplate ? templateDraftKey(professionalId, templateId) : programDraftKey(professionalId, studentId, programId)
  return <TrainingProgramEditor key={draftKey} {...{ studentId, programId, templateId, isTemplate, professionalId, draftKey }} />
}

function TrainingProgramEditor({ studentId, programId, templateId, isTemplate, professionalId, draftKey }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [screen, setScreen] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [localDraft, setLocalDraft] = useState(() => readProgramDraft(draftKey))
  const addedCount = location.state?.addedActivityCount || Number(Boolean(location.state?.addedActivityId))
  const [restored, setRestored] = useState(() => Boolean(localDraft && !addedCount))
  const [notice, setNotice] = useState(() => addedCount ? `${addedCount} ${addedCount === 1 ? 'exercício adicionado' : 'exercícios adicionados'}.` : '')
  const [expandedActivity, setExpandedActivity] = useState(null)
  const [reviewRequested, setReviewRequested] = useState(false)
  const [discardRequested, setDiscardRequested] = useState(false)
  const removedForUndo = useRef(new Map())
  const exercisesHeading = useRef(null)
  const [storageWarning, setStorageWarning] = useState(false)
  const [nameError, setNameError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [reuseSource, setReuseSource] = useState(!programId && !templateId ? location.state?.reuseSourceId ?? null : null)
  const [reuseKind, setReuseKind] = useState(['own', 'official'].includes(location.state?.reuseKind) ? location.state.reuseKind : 'program')
  const [archiveRequested, setArchiveRequested] = useState(false)
  const [reuseOpen, setReuseOpen] = useState(Boolean(reuseSource))
  const [reuseUndo, setReuseUndo] = useState(null)
  const [saveCheck, setSaveCheck] = useState(null)
  const [retryApproved, setRetryApproved] = useState(false)
  const [showModalities, setShowModalities] = useState(false)
  const [modalityNotice, setModalityNotice] = useState('')
  const latestDraft = useRef(null)
  const activeSave = useRef(null)
  const formError = useRef(null)
  const toaster = usePromiseToast()
  const catalog = useModalidadesCatalogo({ includeGlobal: showModalities || (reuseOpen && !programId) ? 'always' : 'when-empty' })
  const { global, modalidades } = catalog

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      isTemplate ? [] : api.get('/vinculos/alunos', { signal: controller.signal, skipGlobalLoading: true }).then(({ data }) => data),
      templateId ? buscarModelo(templateId, controller.signal) : programId ? buscarPrograma(programId, controller.signal, { skipGlobalLoading: true }) : Promise.resolve(null),
    ]).then(([students, program]) => {
      if (controller.signal.aborted) return
      const student = students.find((item) => item.id === studentId)
      if ((!isTemplate && !student) || (program && (program.profissionalId !== professionalId || (!isTemplate && program.alunoId !== studentId)))) {
        setScreen({ attempt, error: isTemplate ? 'Modelo não encontrado.' : student ? 'Este programa não pertence a este perfil.' : 'Aluno não encontrado ou sem vínculo ativo.' })
        return
      }
      const baseDraft = program ? {
        nome: program.nome,
        iconeUrl: program.iconeUrl || '',
        alunoId: studentId,
        modalidadeId: program.modalidadeId,
        atividades: program.atividades.map((activity) => ({ ...activity, modalidadeId: program.modalidadeId })),
        ...(isTemplate && { descricao: program.descricao ?? '', atualizadoEm: program.atualizadoEm }),
      } : EMPTY_DRAFT(studentId)
      setScreen({ attempt, student, students, baseDraft })
    }).catch((failure) => {
      if (!controller.signal.aborted) {
        const error = failure.response || failure.request ? getApiErrorMessage(failure, 'Não foi possível carregar os dados do programa.') : failure.message
        setScreen({ attempt, error, retryable: ![403, 404].includes(failure.status) })
      }
    })
    return () => controller.abort()
  }, [attempt, professionalId, studentId, programId, isTemplate, templateId])

  useEffect(() => () => { activeSave.current = null }, [])

  useEffect(() => {
    if (error) formError.current?.focus()
  }, [error])

  useLayoutEffect(() => {
    if (!screen?.baseDraft) return
    if (location.state?.editorScroll) window.scrollTo(0, location.state.editorScroll)
    if (location.state?.focusExercises) exercisesHeading.current?.focus({ preventScroll: true })
  }, [screen, location.state])

  const sourceDraft = localDraft ?? screen?.baseDraft
  const automaticModalityId = !programId && !templateId && !catalog.loading && !catalog.error && modalidades.length === 1 ? modalidades[0].id : ''
  const draft = sourceDraft && { ...sourceDraft, modalidadeId: sourceDraft.modalidadeId || automaticModalityId }
  const prescriptions = useProgramPrescriptions(screen?.baseDraft && draft?.atividades)
  const savedMedia = new Map(screen?.baseDraft?.atividades.map((activity) => [activity.atividadeId, activity.midiaUrl]))
  const programIcon = draft?.iconeUrl || screen?.baseDraft?.iconeUrl
  const visibleActivities = draft?.atividades ?? []
  const reviews = new Map(visibleActivities.map((activity) => [activity.atividadeId, reviewPrescription(activity, prescriptions.results[activity.atividadeId], { partial: isTemplate })]))
  const incomplete = visibleActivities.filter((activity) => reviews.get(activity.atividadeId).blocking)
  const definedCount = visibleActivities.filter((activity) => reviews.get(activity.atividadeId).state === 'defined').length
  const suggestions = visibleActivities.flatMap((activity) => {
    const entries = suggestionInputs(activity, prescriptions.results[activity.atividadeId], { collective: true })
    return entries ? [{ id: activity.atividadeId, entries }] : []
  })
  const legacyApi = visibleActivities.some(({ atividadeId }) => prescriptions.results[atividadeId]?.temSuporteAPadrao === false)
  const modalityNames = new Map(modalidades.map((item) => [item.id, item.nome]))
  const sourceModalityNames = new Map([...global.modalidades, ...modalidades].map((item) => [item.id, item.nome]))
  const modalityReady = !catalog.loading && !catalog.error && modalityNames.has(draft?.modalidadeId)
  const editProfilePath = isTemplate ? '/modelos' : `/alunos/${studentId}`
  const editorLabel = isTemplate ? 'modelo' : 'programa'
  const backLabel = isTemplate ? 'Voltar aos modelos' : 'Voltar ao perfil'

  function updateDraft(update) {
    const current = latestDraft.current ?? draft
    const next = { ...current, modalidadeId: current.modalidadeId || automaticModalityId, ...(typeof update === 'function' ? update(current) : update) }
    latestDraft.current = next
    setLocalDraft(next)
    setStorageWarning(!writeProgramDraft(draftKey, next))
    setError('')
    return next
  }

  function discardDraft() {
    clearProgramDraft(draftKey)
    latestDraft.current = null
    removedForUndo.current.clear()
    setLocalDraft(null)
    setRestored(false)
    setNotice('')
    setExpandedActivity(null)
    setReviewRequested(false)
    setDiscardRequested(false)
    setStorageWarning(false)
    setNameError('')
    setSaveCheck(null)
    setRetryApproved(false)
    setReuseUndo(null)
    setError('')
  }

  function closeReuse() {
    setReuseOpen(false)
    setReuseSource(null)
    if (location.state?.reuseSourceId) navigate(location.pathname, { replace: true, state: null })
  }

  function openReuse(kind) {
    if (kind !== reuseKind) setReuseSource(null)
    setReuseKind(kind)
    setReuseOpen(true)
  }

  function importProgram(source, options) {
    if (programId || templateId || !screen?.baseDraft || !modalityNames.has(source.modalidadeId)) return false
    const before = latestDraft.current ?? localDraft
    const next = applyProgramImport(before ?? sourceDraft, source, options)
    if (!next) return false
    if (options.mode === 'replace') removedForUndo.current.clear()
    setReuseUndo({ before, after: updateDraft(next) })
    setNameError('')
    setReviewRequested(false)
    setNotice(isTemplate ? 'Estrutura importada para o modelo.' : 'Estrutura importada. Revise as metas antes de salvar.')
    closeReuse()
    requestAnimationFrame(() => exercisesHeading.current?.focus())
    return true
  }

  function undoImport() {
    if (!reuseUndo || latestDraft.current !== reuseUndo.after) return
    const { before } = reuseUndo
    latestDraft.current = before
    setLocalDraft(before)
    if (before) setStorageWarning(!writeProgramDraft(draftKey, before))
    else {
      clearProgramDraft(draftKey)
      setStorageWarning(false)
    }
    setReuseUndo(null)
    setNotice('Importação desfeita.')
  }

  async function checkProgramSave() {
    if (saveCheck?.loading) return
    setSaveCheck({ loading: true })
    try {
      const items = await listarProgramas()
      setSaveCheck({ items: items.filter((program) => program.alunoId === studentId && program.profissionalId === professionalId &&
        program.nome === draft.salvamentoIncerto) })
    } catch (failure) {
      setSaveCheck({ error: failure.message })
    }
  }

  function openActivityLibrary() {
    if (!modalityReady || saving) return
    writeProgramDraft(draftKey, draft)
    const previous = draft.selecao?.modalidadeId === draft.modalidadeId ? draft.selecao.filtros : ''
    const filters = new URLSearchParams(previous || '')
    filters.set('modalidadeId', draft.modalidadeId)
    navigate(`/atividades?${filters}`, {
      state: { studentId, returnTo: location.pathname, ownerId: professionalId, modalityName: modalityNames.get(draft.modalidadeId), editorScroll: window.scrollY },
    })
  }

  function moveActivity(index, direction) {
    const target = index + direction
    if (target < 0 || target >= visibleActivities.length) return
    const activities = [...draft.atividades]
    const from = activities.indexOf(visibleActivities[index])
    const to = activities.indexOf(visibleActivities[target])
    ;[activities[from], activities[to]] = [activities[to], activities[from]]
    updateDraft({ atividades: activities.map((item, order) => ({ ...item, ordem: order + 1 })) })
  }

  function removeActivity(activity) {
    if (saving) return
    const id = activity.atividadeId
    const index = draft.atividades.findIndex((item) => item.atividadeId === id)
    const followingId = draft.atividades[index + 1]?.atividadeId
    const removal = { activity }
    removedForUndo.current.set(id, removal)
    const withOrder = (items) => items.map((item, position) => ({ ...item, ordem: position + 1 }))

    toaster.show(async () => {
      updateDraft((current) => ({
        atividades: withOrder(current.atividades.filter((item) => item.atividadeId !== id)),
      }))
    }, {
      loading: 'Removendo atividade',
      success: ['Atividade removida', activity.nome || 'Rascunho do programa'],
      error: 'Não foi possível restaurar a atividade',
      undo: {
        success: 'Atividade restaurada',
        run: async () => updateDraft((current) => {
          if (removedForUndo.current.get(id) !== removal || current.atividades.some((item) => item.atividadeId === id)) return {}
          removedForUndo.current.delete(id)
          const items = [...current.atividades]
          const following = items.findIndex((item) => item.atividadeId === followingId)
          items.splice(following >= 0 ? following : index, 0, removal.activity)
          return { atividades: withOrder(items) }
        }),
      },
    })
  }

  function changePrescription(id, entries) {
    updateDraft((current) => ({
      atividades: current.atividades.map((activity) => {
        if (activity.atividadeId !== id) return activity
        const previous = prescriptionInputs(activity)
        const removed = new Set(activity.metasRemovidas)
        const fields = prescriptions.results[id]?.campos ?? []
        const resolved = new Set()
        for (const [key, value] of Object.entries(entries)) {
          if (value === previous[key]) continue
          if (value.trim()) {
            removed.delete(key)
            const field = fields.find(({ chave }) => chave === key)
            if (field && Object.hasOwn(validarValoresAtividade([field], entries).valores, key)) resolved.add(key)
          } else if (previous[key]?.trim()) removed.add(key)
        }
        return {
          ...activity, entradas: entries, metasRemovidas: [...removed],
          revisoesImportacao: activity.revisoesImportacao?.filter(({ chave }) => !resolved.has(chave)),
        }
      }),
    }))
  }

  function resolveImportReview(id, key, accept) {
    updateDraft((current) => ({
      atividades: current.atividades.map((activity) => {
        if (activity.atividadeId !== id) return activity
        const review = activity.revisoesImportacao?.find(({ chave }) => chave === key)
        const definition = prescriptions.results[id]
        const retired = retiredPrescriptionKeys(activity, definition, isTemplate).includes(key)
        if (!review && !retired) return activity
        const entradas = { ...prescriptionInputs(activity) }
        const removed = new Set(activity.metasRemovidas)
        if (accept) {
          const field = definition?.campos?.find(({ chave }) => chave === key)
          if (entradas[key]?.trim() || !importedValueIsValid(field, review?.valor)) return activity
          entradas[key] = String(review.valor)
          removed.delete(key)
        } else if (retired || !entradas[key]?.trim()) {
          if (retired) delete entradas[key]
          removed.add(key)
        }
        return {
          ...activity, entradas, metasRemovidas: [...removed],
          revisoesImportacao: activity.revisoesImportacao?.filter(({ chave }) => chave !== key),
        }
      }),
    }))
  }

  function applyPrescriptions(updates, suggested = false) {
    const byId = new Map(updates.map(({ id, entries }) => [id, entries]))
    updateDraft((current) => ({
      desfazerMetas: current.atividades.filter((activity) => byId.has(activity.atividadeId))
        .map((activity) => prescriptionUndo(activity, byId.get(activity.atividadeId))),
      atividades: current.atividades.map((activity) => byId.has(activity.atividadeId)
        ? { ...activity, entradas: byId.get(activity.atividadeId) } : activity),
    }))
    setNotice(suggested ? `Metas habituais aplicadas a ${updates.length} ${updates.length === 1 ? 'exercício' : 'exercícios'}.`
      : `Metas aplicadas a ${updates.length} ${updates.length === 1 ? 'exercício' : 'exercícios'}.`)
  }

  function undoPrescriptions() {
    const undo = draft.desfazerMetas
    if (!undo?.length) return
    const previous = new Map(undo.map((item) => [item.atividadeId, item]))
    for (const [id, removal] of removedForUndo.current) {
      if (previous.has(id)) removal.activity = restorePrescriptionInputs(removal.activity, previous.get(id))
    }
    updateDraft((current) => ({
      desfazerMetas: undefined,
      atividades: current.atividades.map((activity) => previous.has(activity.atividadeId)
        ? restorePrescriptionInputs(activity, previous.get(activity.atividadeId)) : activity),
    }))
    setNotice('Valores anteriores restaurados.')
  }

  function focusPrescription(id) {
    setExpandedActivity(id)
    requestAnimationFrame(() => document.getElementById(`metas-${id}`)?.focus())
  }

  async function handleSave(event) {
    event.preventDefault()
    if (activeSave.current || !screen?.baseDraft || (draft.salvamentoIncerto && !retryApproved)) return
    if (!draft.nome.trim()) {
      setNameError(`Informe um nome para o ${editorLabel}.`)
      event.currentTarget.elements.namedItem('program-name')?.focus()
      return
    }
    if (!modalityReady) {
      setError(`Selecione ou habilite uma modalidade para salvar o ${editorLabel}.`)
      return
    }
    if (!draft.atividades.length) {
      setError(`Adicione pelo menos uma atividade ao ${editorLabel}.`)
      return
    }
    if (incomplete.length) {
      setReviewRequested(true)
      focusPrescription(incomplete[0].atividadeId)
      return
    }
    const atividades = draft.atividades.map((activity, index) => {
      const { atividadeId } = activity
      const valores = reviews.get(atividadeId).valores
      const item = { atividadeId, ordem: index + 1 }
      if (isTemplate) return valores && Object.keys(valores).length ? { ...item, valores } : item
      return valores ? { ...item, valores } : atividadeId
    })
    setReviewRequested(false)
    const request = { snapshot: JSON.stringify(readProgramDraft(draftKey)) }
    activeSave.current = request
    setSaving(true)
    setError('')
    const body = {
      ...(isTemplate ? { descricao: draft.descricao?.trim() || undefined } : { alunoId: studentId }),
      nome: draft.nome.trim(),
      ...(programIcon?.trim() ? { iconeUrl: programIcon.trim() } : {}),
      modalidadeId: draft.modalidadeId,
      atividades,
    }
    try {
      if (isTemplate) {
        if (templateId) await atualizarModelo(templateId, { ...body, atualizadoEm: draft.atualizadoEm })
        else await criarModelo(body)
      } else if (programId) await atualizarPrograma(programId, body)
      else await criarPrograma(body)
      // Uma navegação durante o salvamento pode ter deixado um rascunho mais recente.
      if (activeSave.current === request || JSON.stringify(readProgramDraft(draftKey)) === request.snapshot) {
        clearProgramDraft(draftKey)
      }
      if (activeSave.current === request) {
        navigate(editProfilePath, { replace: true, state: { message: isTemplate ? 'Modelo salvo.' : programId ? 'Programa atualizado.' : 'Programa salvo.', ...(isTemplate && { own: true }) } })
      }
    } catch (failure) {
      if (activeSave.current === request) {
        if (!isTemplate && !programId && (failure.status === undefined || failure.status >= 500)) {
          updateDraft({ salvamentoIncerto: body.nome })
          setRetryApproved(false)
          setSaveCheck(null)
          requestAnimationFrame(() => document.getElementById('program-save-uncertain')?.focus())
        } else setError(failure.message || 'Não foi possível salvar o programa.')
        if ([403, 404].includes(failure.status)) catalog.retry()
      }
    } finally {
      if (activeSave.current === request) {
        activeSave.current = null
        setSaving(false)
      }
    }
  }

  async function archiveTemplate() {
    if (activeSave.current) return
    const request = {}
    activeSave.current = request
    setSaving(true)
    setError('')
    try {
      await arquivarModelo(templateId, draft.atualizadoEm)
      if (activeSave.current !== request) return
      clearProgramDraft(draftKey)
      navigate('/modelos', { replace: true, state: { message: 'Modelo arquivado.', own: true } })
    } catch (failure) {
      if (activeSave.current === request) setError(failure.message)
    } finally {
      if (activeSave.current === request) {
        activeSave.current = null
        setSaving(false)
      }
    }
  }

  if (screen?.attempt !== attempt) return <main className="training-program-page"><div className="training-program-page__container"><div className="training-program-status" role="status"><span className="training-program-spinner" /><span>Carregando {editorLabel}…</span></div></div></main>
  if (screen.error) return <main className="training-program-page"><div className="training-program-page__container"><Link className="training-program-back" to={editProfilePath}><ArrowLeft size={16} /> {backLabel}</Link><div className="training-program-error" role="alert">{screen.error}</div>{screen.retryable && <button className="secondary-button compact-button" type="button" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button>}</div></main>

  return <main className="training-program-page">
    <div className="training-program-page__container">
      <header className="training-program-header">
        <Link className="training-program-back" to={editProfilePath}><ArrowLeft size={16} /> {backLabel}</Link>
        <div className="training-program-header__content">
          <h1>{isTemplate ? (templateId ? 'Editar modelo' : 'Criar modelo de treino') : programId ? 'Editar programa' : 'Montar programa de treino'}</h1>
          {screen.student && <div className="training-program-student"><span><UserRound size={18} /></span><strong>{screen.student.name}</strong></div>}
        </div>
        <div className="program-template-actions">
          {!isTemplate && <button className="secondary-button compact-button" type="button" onClick={() => openReuse('program')} disabled={saving}>Reutilizar programa</button>}
          {!isTemplate && !programId && <>
            <button className="secondary-button compact-button" type="button" onClick={() => openReuse('official')} disabled={saving}>Modelo pronto do DESHI</button>
            <button className="secondary-button compact-button" type="button" onClick={() => openReuse('own')} disabled={saving}>Meus modelos</button>
            <button className="secondary-button compact-button" type="button" onClick={() => document.getElementById('program-name')?.focus()} disabled={saving}>Montar do zero</button>
          </>}
          {programId && !saving && <Link className="secondary-button compact-button" to="/modelos/novo" state={{ reuseSourceId: programId }}>Salvar como modelo</Link>}
          {templateId && <button className="secondary-button compact-button" type="button" onClick={() => setArchiveRequested(true)} disabled={saving}>Arquivar modelo</button>}
        </div>
      </header>

      {archiveRequested && <aside className="training-program-draft" aria-label="Arquivar modelo">
        <p>O modelo sairá da sua lista. Os programas criados a partir dele serão preservados.</p>
        <div className="program-template-actions">
          <button className="secondary-button compact-button" type="button" onClick={() => setArchiveRequested(false)} disabled={saving}>Cancelar</button>
          <button className="secondary-button compact-button" type="button" onClick={archiveTemplate} disabled={saving}>Confirmar arquivamento</button>
        </div>
      </aside>}
      {reuseOpen && (programId
        ? <ProgramReuseDestination sourceId={programId} studentId={studentId} onClose={closeReuse}
          onChoose={(destination) => navigate(`/alunos/${encodeURIComponent(destination)}/programas/novo`, { state: { reuseSourceId: programId } })} />
        : <ProgramReuseDialog sourceId={reuseSource} kind={reuseKind} onSelect={setReuseSource} onClose={closeReuse}
          title={isTemplate ? 'Salvar programa como modelo' : undefined} nameLabel={isTemplate ? 'Nome do novo modelo' : undefined}
          onKindChange={reuseKind !== 'program' ? openReuse : undefined}
          professionalId={professionalId} studentId={studentId} students={screen.students} draft={sourceDraft}
          enabled={new Set(modalityNames.keys())} modalityNames={sourceModalityNames}
          modalitiesLoading={catalog.loading} modalityError={catalog.error} retryModalities={catalog.retry}
          onConfigure={() => { setReuseOpen(false); setShowModalities(true) }} onImport={importProgram} />)}

      {localDraft && <aside className="training-program-draft">
        <p role="status">{restored ? 'Rascunho retomado neste navegador.' : 'Rascunho local'}</p>
        {discardRequested ? <div className="program-prescription-actions">
          <button className="secondary-button compact-button" type="button" onClick={() => setDiscardRequested(false)}>Manter rascunho</button>
          <button className="secondary-button compact-button" type="button" onClick={discardDraft} disabled={saving}>Confirmar descarte</button>
        </div> : <button className="secondary-button compact-button" type="button" onClick={() => setDiscardRequested(true)} disabled={saving}>Descartar rascunho</button>}
      </aside>}
      {storageWarning && <p className="training-program-form-error" role="status">Parte do rascunho não pôde ser guardada para o próximo recarregamento. Reabra esta tela na mesma aba para recuperar os dados guardados.</p>}

      <form className="training-program-form" onSubmit={handleSave} noValidate aria-busy={saving}>
        <section className="training-program-section" aria-labelledby="program-details-title">
          <div className="training-program-section__heading">
            <span className="training-program-section__icon"><ModalityIcon modalityId={draft.modalidadeId} modalityName={modalityNames.get(draft.modalidadeId)} size={20} />
              {programIcon && <img src={programIcon} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true }} />}
            </span><h2 id="program-details-title">{isTemplate ? 'Modelo' : 'Programa'}</h2>
          </div>
          <div className="training-program-fields">
            <div className="training-program-field"><label htmlFor="program-name">Nome do {editorLabel}</label><input id="program-name" name="program-name" autoComplete="off" maxLength="100" value={draft.nome} onChange={(event) => { updateDraft({ nome: event.target.value }); setNameError('') }} placeholder="Ex.: Condicionamento — fase 1" disabled={saving} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'program-name-error' : undefined} />{nameError && <span id="program-name-error" className="training-program-field__error">{nameError}</span>}</div>
            <div className="training-program-field"><label htmlFor="program-modality">Modalidade</label><select id="program-modality" value={draft.modalidadeId} onChange={(event) => updateDraft({ modalidadeId: event.target.value, atividades: [], prescricaoRapida: undefined, desfazerMetas: undefined })} disabled={saving || catalog.loading || Boolean(catalog.error) || modalidades.length === 0 || draft.atividades.length > 0}><option value="" disabled={Boolean(automaticModalityId)}>Selecione uma modalidade</option>{draft.modalidadeId && !modalityNames.has(draft.modalidadeId) && <option value={draft.modalidadeId}>{catalog.loading || catalog.error ? "Modalidade atual" : "Modalidade atual indisponível"}</option>}{modalidades.map((modality) => <option key={modality.id} value={modality.id}>{modality.nome}</option>)}</select>{draft.atividades.length > 0 && <span className="training-program-field__hint">Remova as atividades antes de trocar a modalidade.</span>}</div>
          </div>
          {isTemplate && <div className="training-program-field">
            <label htmlFor="template-description">Descrição (opcional)</label>
            <textarea id="template-description" rows={2} maxLength={1000} disabled={saving} value={draft.descricao ?? ''}
              onChange={(event) => updateDraft({ descricao: event.target.value })} />
          </div>}
          {catalog.loading && <p className="catalog-status" role="status">Carregando suas modalidades…</p>}
          {catalog.error && <div className="catalog-error">
            <p className="feedback error" role="alert">{catalog.error}</p>
            <button className="secondary-button compact-button" type="button" onClick={catalog.retry}>Recarregar modalidades</button>
          </div>}
          {!catalog.loading && !catalog.error && (showModalities || modalidades.length === 0) && <div className="training-program-modalities">
            {modalidades.length === 0 && !global.loading && !global.error && global.modalidades.length > 0 &&
              <p className="training-program-field__hint">Configure suas modalidades para adicionar atividades ao programa.</p>}
            <ModalidadesSelection catalog={global.modalidades} loading={global.loading} loadError={global.error} retryLoad={global.retry} initial={modalidades} onSaved={(saved) => {
              catalog.replace(saved)
              setShowModalities(false)
              setModalityNotice('Modalidades salvas.')
              setError('')
            }} />
          </div>}
          {!catalog.loading && !catalog.error && !showModalities && modalidades.length > 0 && draft.modalidadeId && !modalityReady &&
            <div className="training-program-modalities">
              <p className="training-program-field__hint">A modalidade deste programa não está habilitada. Reative-a para editar ou salvar o treino.</p>
              <button type="button" className="secondary-button compact-button" onClick={() => setShowModalities(true)}>Configurar modalidades</button>
            </div>}
          {modalityNotice && <p className="feedback success" role="status">{modalityNotice}</p>}
        </section>

        <section className="training-program-section" aria-labelledby="program-activities-title">
          <div className="training-program-section__heading">
            <h2 id="program-activities-title" ref={exercisesHeading} tabIndex={-1}>
              Exercícios <span className="training-program-count">{visibleActivities.length}</span>
            </h2>
            <button className="secondary-button compact-button training-program-add" type="button" onClick={openActivityLibrary}
              disabled={!modalityReady || saving}>
              <Plus size={17} aria-hidden="true" /> Adicionar exercícios
            </button>
          </div>
          {notice && <p className="feedback success" role="status">{notice}</p>}
          {reuseUndo && localDraft === reuseUndo.after && <button type="button" className="secondary-button compact-button" disabled={saving}
            onClick={undoImport}>Desfazer importação</button>}
          {visibleActivities.length > 0 && <div className="program-prescription-overview">
            <p>{visibleActivities.length} {visibleActivities.length === 1 ? 'exercício' : 'exercícios'} · {definedCount} com metas definidas · {incomplete.length} para revisar</p>
            {legacyApi && <p className="training-program-field__hint">Metas habituais indisponíveis no momento. Você pode preencher as metas normalmente.</p>}
            <div className="program-prescription-actions">
              {suggestions.length > 0 && <button type="button" className="secondary-button compact-button" disabled={saving}
                onClick={() => applyPrescriptions(suggestions, true)}>Usar minhas metas habituais ({suggestions.length})</button>}
              {draft.desfazerMetas?.length > 0 && <button type="button" className="secondary-button compact-button" disabled={saving}
                onClick={undoPrescriptions}>Desfazer aplicação de metas</button>}
            </div>
            <QuickPrescription modalityId={draft.modalidadeId} activities={visibleActivities} definitions={prescriptions.results} disabled={saving} onApply={applyPrescriptions}
              options={draft.prescricaoRapida} onOptionsChange={(prescricaoRapida) => updateDraft({ prescricaoRapida })} />
          </div>}
          {reviewRequested && incomplete.length > 0 && <div className="training-program-form-error" role="alert">
            <p>Revise {incomplete.length} {incomplete.length === 1 ? 'exercício antes de salvar' : 'exercícios antes de salvar'}.</p>
            <ul>{incomplete.map((item) => <li key={item.atividadeId}>
              <button type="button" onClick={() => focusPrescription(item.atividadeId)}>{item.nome || 'Atividade'}</button>
            </li>)}</ul>
          </div>}

          {!modalityReady && <p className="training-program-field__hint">Habilite e selecione uma modalidade para ver os exercícios compatíveis.</p>}
          {visibleActivities.length > 0 ? <ol className="training-program-activities">
            {visibleActivities.map((activity, index) => {
              const id = activity.atividadeId
              const name = activity.nome || 'Atividade'
              const expanded = expandedActivity === id
              const definition = prescriptions.results[id]
              const review = reviews.get(id)
              const media = activity.midiaUrl || savedMedia.get(id) || definition?.midiaUrl
              const fallback = <span className="program-activity-no-media" role="img" aria-label="Sem demonstração disponível">
                <ModalityIcon modalityId={draft.modalidadeId} size={21} />
              </span>
              return <li key={id}>
                <SwipeDeleteCard label={`Remover ${name}`} disabled={saving} onRemove={() => removeActivity(activity)}>
                  <div className="training-program-activity">
                    <span className="training-program-activity__order" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <span className="program-activity-media">
                      <ExerciseMedia src={media} alt={`Demonstração de ${name}`} preview className="program-activity-media__content" fallback={fallback} />
                    </span>
                    <div className="training-program-activity__copy">
                      <strong>{name}</strong>
                      <span className="program-prescription-state" data-state={review.state}>{review.label}</span>
                      {definition?.campos?.length > 4 && !expanded && <span>{prescriptionSummary(activity)}</span>}
                    </div>
                    <div className="training-program-activity__actions">
                      <button type="button" aria-label={`Mover ${name} para cima`} title="Mover para cima" disabled={index === 0 || saving} onClick={() => moveActivity(index, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
                      <button type="button" aria-label={`Mover ${name} para baixo`} title="Mover para baixo" disabled={index === visibleActivities.length - 1 || saving} onClick={() => moveActivity(index, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
                    </div>
                  </div>
                </SwipeDeleteCard>
                <ProgramPrescription activity={activity} definition={definition} review={review} retry={() => prescriptions.retry(id)}
                  disabled={saving} showErrors={reviewRequested} expanded={expanded}
                  onToggle={() => setExpandedActivity(expanded ? null : id)}
                  onChange={(entries) => changePrescription(id, entries)}
                  onResolveImport={(key, accept) => resolveImportReview(id, key, accept)} partial={isTemplate} />
              </li>
            })}
          </ol> : <p className="training-program-field__hint">Selecione exercícios do catálogo e ajuste as metas aqui.</p>}
        </section>

        {error && <p className="training-program-form-error" ref={formError} tabIndex={-1} role="alert">{error}</p>}
        {draft.salvamentoIncerto && <section className="program-save-review" aria-labelledby="program-save-uncertain">
          <p id="program-save-uncertain" role="alert" tabIndex={-1}>O servidor pode ter criado o programa. Confira os programas deste aluno antes de enviar novamente.</p>
          <button type="button" className="secondary-button compact-button" onClick={checkProgramSave} disabled={saveCheck?.loading || saving}>
            {saveCheck?.loading ? 'Conferindo programas…' : 'Conferir programas existentes'}
          </button>
          {saveCheck?.error && <p role="alert">{saveCheck.error}</p>}
          {saveCheck?.items && <>
            {saveCheck.items.length ? <ul>{saveCheck.items.map((program) => <li key={program.id}>
              <Link to={`/alunos/${studentId}/programas/${program.id}/editar`}>{program.nome} · {program.atividades?.length ?? 0} exercícios</Link>
              {program.criadoEm && <small> · {new Date(program.criadoEm).toLocaleString('pt-BR')}</small>}
            </li>)}</ul> : <p role="status">Nenhum programa com o nome enviado foi encontrado para este aluno.</p>}
            {!retryApproved && <button type="button" className="secondary-button compact-button" onClick={() => setRetryApproved(true)}>Permitir novo salvamento</button>}
          </>}
        </section>}
        <footer className="training-program-footer"><span><strong>{visibleActivities.length}</strong>{visibleActivities.length === 1 ? ' exercício' : ' exercícios'}</span><button className="training-program-save" type="submit" disabled={saving || Boolean(draft.salvamentoIncerto && !retryApproved)}>{saving ? <><span className="training-program-save__spinner" aria-hidden="true" />Salvando…</> : <><Save size={17} />Salvar {editorLabel}</>}</button></footer>
      </form>
    </div>
    <div inert={saving}>
      <Toaster toaster={toaster} className="deshi-action-toasts !fixed" />
    </div>
  </main>
}

export default TrainingProgramEditorPage
