import { useEffect, useRef, useState } from 'react'
import { definirCamposAtividade } from '../../services/configuracoes-atividades.service.js'
import ActivityFieldOptions from './ActivityFieldOptions.jsx'
import './ConfigurarAtividade.css'

export default function DefinirInformacoes({ atividadeId, onDefined, inline = false }) {
  const [campos, setCampos] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending.current) return
    if (!campos.length) {
      setError('Escolha pelo menos uma informação para a atividade.')
      const container = inline ? event.currentTarget.parentElement : event.currentTarget
      container.querySelector('input')?.focus()
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setSaving(true)
    setError('')
    try {
      await definirCamposAtividade(atividadeId, campos, controller.signal)
      if (!controller.signal.aborted) onDefined()
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message)
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  const Container = inline ? 'div' : 'form'
  return (
    <Container className="definition-form" onSubmit={inline ? undefined : handleSubmit} aria-busy={saving}>
      <ActivityFieldOptions campos={campos} disabled={saving} onChange={(next) => { setCampos(next); setError('') }} />
      {error && <p className="feedback error" role="alert">{error}</p>}
      {saving && <p className="catalog-status" role="status">Salvando informações...</p>}
      <button className="primary-button" type={inline ? 'button' : 'submit'} onClick={inline ? handleSubmit : undefined} disabled={saving}>{saving ? 'Salvando...' : 'Salvar informações'}</button>
    </Container>
  )
}
