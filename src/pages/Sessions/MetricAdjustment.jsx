import { useEffect, useRef, useState } from 'react'
import StudentButton from '../../components/StudentButton.jsx'
import { validarValoresAtividade } from '../../utils/metricas-atividade.js'
import { executionFieldLabel, measuredField } from './sessionExecution.js'

export default function MetricAdjustment({ field, initial, onSave, onClose }) {
  const dialog = useRef(null)
  const heading = useRef(null)
  const [value, setValue] = useState(initial ?? '')
  const [error, setError] = useState('')
  const step = field.tipo === 'decimal' ? field.chave === 'cargaKg' ? 0.5 : 0.1 : 1

  useEffect(() => {
    const element = dialog.current
    const previous = document.activeElement
    element.showModal()
    heading.current.focus({ preventScroll: true })
    return () => {
      element.close()
      previous?.focus({ preventScroll: true })
    }
  }, [])

  function adjust(direction) {
    const entered = Number(value.replace(',', '.'))
    const base = value.trim() && Number.isFinite(entered) ? entered : (field.min ?? 0) - step
    const next = Math.min(field.max ?? Infinity, Math.max(field.min ?? 0, base + step * direction))
    setValue(String(Number(next.toFixed(4))))
    setError('')
  }

  function confirm(event) {
    event.preventDefault()
    const { errors } = validarValoresAtividade([field], { [field.chave]: value })
    if (errors[field.chave]) { setError(errors[field.chave]); return }
    onSave(value.trim())
  }

  return <dialog ref={dialog} className="activity-metric-sheet" aria-labelledby="activity-adjust-title"
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <form onSubmit={confirm}>
      <h2 ref={heading} id="activity-adjust-title" tabIndex={-1}>{executionFieldLabel(field)}</h2>
      <div className="activity-metric-stepper">
        <button type="button" onClick={() => adjust(-1)} aria-label="Diminuir">−</button>
        <input aria-label={executionFieldLabel(field)} inputMode={field.tipo === 'decimal' ? 'decimal' : 'numeric'} value={value}
          aria-describedby={error ? 'activity-adjust-error' : undefined} aria-invalid={Boolean(error)}
          onChange={(event) => { setValue(event.target.value); setError('') }} />
        <button type="button" onClick={() => adjust(1)} aria-label="Aumentar">+</button>
      </div>
      {error && <p id="activity-adjust-error" role="alert">{error}</p>}
      <div className="activity-metric-actions">
        <StudentButton variant="secondary" type="button" onClick={onClose}>Cancelar</StudentButton>
        {measuredField(field) && <StudentButton variant="secondary" type="button" onClick={() => onSave('')}>Usar cronômetro</StudentButton>}
        {!field.obrigatorio && <StudentButton variant="secondary" type="button" onClick={() => onSave('')}>Deixar em aberto</StudentButton>}
        <StudentButton type="submit">Confirmar valor</StudentButton>
      </div>
    </form>
  </dialog>
}
