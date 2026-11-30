import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '../../services/api.js'
import { getApiErrorMessage, getStoredUser } from '../../services/authService.js'
import { saveModalidades } from '../../services/modalidades.service.js'
import { useModalidadesCatalogo } from '../../hooks/useModalidadesCatalogo.js'
import { listarAtividades } from '../../services/atividades.service.js'
import './ProfessionalProfile.css'

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toLocaleUpperCase('pt-BR')).join('') || 'P'
}

export default function ProfessionalProfilePage() {
  const { hash, key } = useLocation()
  const modalitiesHeadingRef = useRef(null)
  const user = getStoredUser() || {}
  const mine = useModalidadesCatalogo({ includeGlobal: 'always' })
  const { global } = mine
  const loadedModalities = !mine.loading && !mine.error && !global.loading && !global.error
  const [summary, setSummary] = useState(null)
  const [summaryAttempt, setSummaryAttempt] = useState(0)
  const [changedSelection, setChangedSelection] = useState(null)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal, skipGlobalLoading: true }
    Promise.allSettled([
      api.get('/vinculos/alunos', options).then(({ data }) => data.length),
      api.get('/programas', options).then(({ data }) => data.length),
      listarAtividades({}, controller.signal, options),
    ]).then(([students, programs, activities]) => {
      if (!controller.signal.aborted) setSummary({
        students: students.value,
        programs: programs.value,
        activities: activities.value,
        partial: [students, programs, activities].some((result) => result.status === 'rejected'),
      })
    })
    return () => controller.abort()
  }, [summaryAttempt])

  useEffect(() => {
    const heading = modalitiesHeadingRef.current
    if (!loadedModalities || !heading || hash !== `#${heading.id}`) return
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'start' })
  }, [hash, key, loadedModalities])

  const initial = useMemo(() => new Set(mine.modalidades.map((item) => item.id)), [mine.modalidades])
  const selected = changedSelection ?? initial
  const isDirty = initial.size !== selected.size || [...initial].some((id) => !selected.has(id))
  const removingModality = [...initial].some((id) => !selected.has(id))
  const personalActivities = summary?.activities?.filter((item) => item.origem === 'PERSONALIZADA' && initial.has(item.modalidadeId))

  function toggleModality(id) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setChangedSelection(next)
    setFeedback(null)
  }

  async function handleSave() {
    if (saving || !isDirty) return
    if (!selected.size) {
      setFeedback({ type: 'error', message: 'Mantenha ao menos uma modalidade selecionada.' })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      const saved = await saveModalidades([...selected])
      mine.replace(saved)
      setChangedSelection(null)
      setFeedback({ type: 'success', message: 'Modalidades de atuação atualizadas.' })
    } catch (error) {
      setFeedback({ type: 'error', message: getApiErrorMessage(error, 'Não foi possível atualizar suas modalidades.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="professional-profile-page">
      <div className="professional-profile-content">
        <header className="professional-profile-header">
          <div><span className="professional-profile-eyebrow">SUA CONTA</span><h1>Perfil</h1><p>Seus dados e sua área de atuação.</p></div>
        </header>

        <section className="professional-profile-identity" aria-label="Dados da conta">
          <div className="professional-profile-avatar" aria-hidden="true">{initials(user.name)}</div>
          <div className="professional-profile-identity__copy"><span>PROFISSIONAL</span><h2>{user.name || 'Seu perfil profissional'}</h2><p>{user.email || 'E-mail não informado'}</p></div>
          <span className="professional-profile-status"><i aria-hidden="true" /> Conta ativa</span>
        </section>

        <section className="professional-profile-stats" aria-label="Resumo da sua conta" aria-busy={!summary}>
          <article className="professional-profile-stat"><span>Alunos vinculados</span><strong>{summary?.students ?? '—'}</strong><small>com acesso à sua área</small></article>
          <article className="professional-profile-stat"><span>Programas de treino</span><strong>{summary?.programs ?? '—'}</strong><small>na sua carteira</small></article>
          <article className="professional-profile-stat"><span>Atividades próprias</span><strong>{personalActivities?.length ?? '—'}</strong><small>nas modalidades selecionadas</small></article>
        </section>
        {summary?.partial && <div className="professional-profile-state">
          <p role="status">Parte do resumo da sua conta está indisponível.</p>
          <button type="button" className="profile-secondary-button" onClick={() => { setSummary(null); setSummaryAttempt((value) => value + 1) }}>Recarregar resumo</button>
        </div>}

        {mine.loading || global.loading ? <div className="professional-profile-state" role="status"><span className="professional-profile-spinner" aria-hidden="true" />Carregando modalidades...</div>
          : mine.error || global.error ? <div className="professional-profile-state is-error">
              <p role="alert">{mine.error || global.error}</p>
              <button type="button" className="profile-secondary-button" onClick={mine.error ? mine.retry : global.retry}>Recarregar modalidades</button>
            </div> : <>
              <section className="professional-profile-section" aria-labelledby="profile-modalities-title">
                <div className="professional-profile-section__heading"><div><span>ATUAÇÃO</span><h2 id="profile-modalities-title" ref={modalitiesHeadingRef} tabIndex={-1}>Suas modalidades</h2><p>Escolha as áreas em que você trabalha. A Biblioteca e os programas usam essa seleção.</p></div><span className="professional-profile-selected-count">{selected.size} {selected.size === 1 ? 'selecionada' : 'selecionadas'}</span></div>
                {global.modalidades.length ? <div className="professional-profile-modalities" role="group" aria-labelledby="profile-modalities-title">{global.modalidades.map((modality) => {
                  const checked = selected.has(modality.id)
                  return <button key={modality.id} type="button" className={`professional-profile-modality${checked ? ' is-selected' : ''}`} aria-pressed={checked} disabled={saving} onClick={() => toggleModality(modality.id)}>
                    <span className="professional-profile-modality__initial" aria-hidden="true">{modality.nome.trim().charAt(0).toLocaleUpperCase('pt-BR')}</span><span>{modality.nome}</span><span className="professional-profile-modality__check" aria-hidden="true">{checked ? '✓' : '+'}</span>
                  </button>
                })}</div> : <div><p className="professional-profile-muted">Nenhuma modalidade disponível no catálogo.</p><button type="button" className="profile-secondary-button" onClick={global.retry}>Atualizar catálogo</button></div>}
                {removingModality && <p className="professional-profile-muted" role="status">Para editar programas de uma modalidade removida, será preciso habilitá-la novamente.</p>}
                <div className="professional-profile-actions"><div aria-live="polite">{feedback && <p className={`professional-profile-feedback is-${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.message}</p>}</div><div className="professional-profile-actions__buttons">{isDirty && <button className="profile-secondary-button" type="button" onClick={() => { setChangedSelection(null); setFeedback(null) }} disabled={saving}>Descartar</button>}<button className="profile-save-button" type="button" onClick={handleSave} disabled={saving || !isDirty || selected.size === 0}>{saving ? 'Salvando...' : 'Salvar modalidades'}</button></div></div>
              </section>

              <section className="professional-profile-section professional-profile-account" aria-labelledby="account-details-title">
                <div className="professional-profile-section__heading"><div><span>CONTA</span><h2 id="account-details-title">Seus dados</h2><p>Informações usadas para identificar seu acesso.</p></div></div>
                <dl><div><dt>Nome</dt><dd>{user.name || 'Não informado'}</dd></div><div><dt>E-mail</dt><dd>{user.email || 'Não informado'}</dd></div><div><dt>Tipo de conta</dt><dd>Profissional</dd></div></dl>
              </section>
            </>}
      </div>
    </main>
  )
}
