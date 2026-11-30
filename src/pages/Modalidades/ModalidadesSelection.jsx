import { useEffect, useId, useRef, useState } from 'react'
import { saveModalidades } from '../../services/modalidades.service.js'
import { getApiErrorMessage } from '../../services/authService.js'
import './Modalidades.css'

export default function ModalidadesSelection({ catalog, loading, loadError, retryLoad, initial = [], onSaved, saveLabel = 'Salvar modalidades' }) {
  const titleId = useId()
  const helpId = useId()
  const [selected, setSelected] = useState(() => new Set(initial.map((item) => item.id)))
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const pending = useRef(null)
  useEffect(() => () => { pending.current = null }, [])

  function toggle(id) {
    if (pending.current) return
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setFeedback(null)
  }

  async function handleSave() {
    if (pending.current) return
    if (selected.size === 0) {
      setFeedback({ type: 'error', message: 'Selecione pelo menos uma modalidade.' })
      return
    }
    const request = {}
    pending.current = request
    setSaving(true)
    setFeedback(null)
    try {
      const saved = await saveModalidades([...selected])
      if (pending.current === request) onSaved(saved)
    } catch (error) {
      if (pending.current === request) setFeedback({ type: 'error', message: getApiErrorMessage(error, 'Não foi possível salvar suas modalidades.') })
    } finally {
      if (pending.current === request) {
        pending.current = null
        setSaving(false)
      }
    }
  }

  return (
    <section className="modalidades-panel" aria-labelledby={titleId} aria-describedby={helpId} aria-busy={loading || saving}>
      <div className="modalidades-panel__heading">
        <div>
          <span className="modalidades-panel__eyebrow">SUA ÁREA DE ATUAÇÃO</span>
          <h2 id={titleId}>Quais modalidades você atende?</h2>
          <p id={helpId}>Selecione uma ou mais opções. Você poderá ajustar isso depois.</p>
        </div>
        {!loading && !loadError && catalog.length > 0 && <span className="modalidades-count" role="status">{selected.size} {selected.size === 1 ? 'selecionada' : 'selecionadas'}</span>}
      </div>

      {loading ? <div className="modalidades-state" role="status"><span className="modalidades-spinner" aria-hidden="true" />Carregando modalidades…</div> : loadError ? <div className="modalidades-state">
        <p className="modalidades-feedback modalidades-feedback--error" role="alert">{loadError}</p>
        <button className="modalidades-secondary-button" type="button" onClick={retryLoad}>Tentar novamente</button>
      </div> : catalog.length === 0 ? <div className="modalidades-state">
        <h3>Nenhuma modalidade disponível</h3><p>O catálogo está vazio no momento.</p>
        <button className="modalidades-secondary-button" type="button" onClick={retryLoad}>Atualizar catálogo</button>
      </div> : <>
        <div className="modalidades-grid" role="group" aria-labelledby={titleId}>
          {catalog.map((item) => {
            const isSelected = selected.has(item.id)
            return <button key={item.id} type="button" className={`modalidade-card${isSelected ? ' is-selected' : ''}`} aria-pressed={isSelected} disabled={saving} onClick={() => toggle(item.id)}>
              <span className="modalidade-card__mark" aria-hidden="true">{item.nome.trim().charAt(0).toLocaleUpperCase('pt-BR')}</span>
              <span className="modalidade-card__name">{item.nome}</span>
              <span className="modalidade-card__check" aria-hidden="true">{isSelected ? '✓' : '+'}</span>
            </button>
          })}
        </div>
        <div className="modalidades-panel__footer">
          <div className="modalidades-panel__feedback" aria-live="polite">
            {selected.size === 0 && !feedback && <p className="modalidades-hint">Escolha pelo menos uma modalidade para continuar.</p>}
            {feedback && <p className={`modalidades-feedback modalidades-feedback--${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.message}</p>}
          </div>
          <button className="modalidades-submit" type="button" onClick={handleSave} disabled={saving || selected.size === 0}>{saving ? <><span className="modalidades-spinner" aria-hidden="true" /> Salvando…</> : <>{saveLabel} <span aria-hidden="true">→</span></>}</button>
        </div>
      </>}
    </section>
  )
}
