import { useEffect, useRef, useState } from 'react'
import { deleteProfile, listProfiles, saveProfile } from '../../services/prescriptionProfiles.service.js'
import { sharedProfileValues } from './programPrescription.js'

export default function PrescriptionProfiles({ modalityId, inputs, onSelect }) {
  const [profiles, setProfiles] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [selection, setSelection] = useState('')
  const [mode, setMode] = useState('')
  const [name, setName] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const selected = profiles.find(({ id }) => id === selection)

  useEffect(() => {
    const controller = new AbortController()
    listProfiles(modalityId, controller.signal).then((items) => {
      if (controller.signal.aborted) return
      setProfiles(items)
      setLoaded(true)
    }, (error) => {
      if (controller.signal.aborted) return
      setFeedback({ message: error.message, error: true })
    })
    return () => controller.abort()
  }, [modalityId, attempt])

  function choose(id) {
    setSelection(id)
    setMode('')
    setFeedback(null)
    const item = profiles.find((profile) => profile.id === id)
    if (item) onSelect(Object.fromEntries(Object.entries(item.valores).map(([key, value]) => [key, String(value)])))
  }

  function begin(nextMode) {
    setMode(nextMode)
    setName(nextMode === 'edit' ? selected.nome : '')
    setFeedback(null)
  }

  async function save() {
    if (pending.current) return
    const valores = sharedProfileValues(inputs)
    if (mode !== 'remove' && (!name.trim() || !valores)) {
      setFeedback({ error: true, message: 'Informe um nome e preencha ao menos uma métrica compartilhável válida.' })
      return
    }
    setFeedback(null)
    pending.current = true
    setBusy(true)
    try {
      if (mode === 'remove') {
        await deleteProfile(selected.id, selected.atualizadoEm)
        setProfiles(current => current.filter(({ id }) => id !== selected.id))
        setSelection('')
      } else {
        const saved = await (mode === 'edit'
          ? saveProfile({ nome: name.trim(), valores, atualizadoEm: selected.atualizadoEm }, selected.id)
          : saveProfile({ modalidadeId: modalityId, nome: name.trim(), valores }))
        setProfiles(current => [...current.filter(({ id }) => id !== saved.id), saved].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
        setSelection(saved.id)
      }
      setFeedback({ message: mode === 'remove' ? 'Perfil excluído.' : 'Perfil salvo.' })
      setMode('')
    } catch (error) {
      setFeedback({ message: error.message, error: true })
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <section className="quick-prescription-profiles" aria-label="Perfis reutilizáveis">
    <div className="training-program-field">
      <label htmlFor="prescription-profile-choice">Perfil reutilizável</label>
      <select id="prescription-profile-choice" disabled={!loaded || busy} value={selected?.id ?? ''} onChange={(event) => choose(event.target.value)}>
        <option value="">{loaded ? 'Escolher perfil' : feedback?.error ? 'Perfis indisponíveis' : 'Consultando perfis…'}</option>
        {profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.nome}</option>)}
      </select>
    </div>
    {loaded && !profiles.length && <p className="training-program-field__hint">Salve as métricas abaixo para usá-las em outros programas.</p>}
    <div className="program-prescription-actions">
      <button type="button" className="secondary-button compact-button" disabled={busy} onClick={() => begin('create')}>Salvar como perfil</button>
      {selected && <>
        <button type="button" className="secondary-button compact-button" disabled={busy} onClick={() => begin('edit')}>Editar perfil</button>
        <button type="button" className="secondary-button compact-button" disabled={busy} onClick={() => begin('remove')}>Excluir perfil</button>
      </>}
    </div>
    {mode && <>
      {mode === 'remove' ? <p>Excluir o perfil “{selected?.nome}”?</p> : <div className="training-program-field">
        <label htmlFor="prescription-profile-name">Nome do perfil</label>
        <input id="prescription-profile-name" maxLength={100} value={name} disabled={busy}
          onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault() }}
          onChange={(event) => setName(event.target.value)} />
      </div>}
      <div className="program-prescription-actions">
        <button type="button" className="secondary-button compact-button" disabled={busy} onClick={() => setMode('')}>Cancelar</button>
        <button type="button" className="primary-button compact-button" disabled={busy || (mode !== 'create' && !selected)} onClick={save}>
          {busy ? 'Aguarde…' : mode === 'remove' ? 'Confirmar exclusão' : 'Salvar perfil'}
        </button>
      </div>
    </>}
    {feedback && <p className="training-program-field__hint" role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
    {(feedback?.error || !loaded && attempt > 0) && <button type="button" className="secondary-button compact-button" disabled={busy}
      onClick={() => { setMode(''); setLoaded(false); setFeedback(null); setAttempt(value => value + 1) }}>Recarregar perfis</button>}
  </section>
}
