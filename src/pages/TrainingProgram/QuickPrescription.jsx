import { useState } from 'react'
import PrescriptionProfiles from './PrescriptionProfiles.jsx'
import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE } from '../../utils/metricas-atividade.js'
import { bulkFields, planBulkPrescriptions } from './programPrescription.js'

export default function QuickPrescription({ activities, definitions, disabled, onApply, options, onOptionsChange, modalityId }) {
  const [opened, setOpened] = useState(false)
  const inputs = options?.entradas ?? {}
  const scope = options?.escopo ?? 'pending'
  const selected = new Set(options?.selecionadas)
  const patchOptions = (patch) => onOptionsChange({ ...options, ...patch })
  const fields = bulkFields(activities, definitions)
  const present = new Set(fields.map(({ chave }) => chave))
  for (const chave of Object.keys(inputs)) {
    if (chave !== 'cargaKg' && !present.has(chave) && Object.hasOwn(METRICAS_ATIVIDADE, chave)) {
      fields.push({ chave, ...METRICAS_ATIVIDADE[chave] })
    }
  }
  const plan = planBulkPrescriptions(activities, definitions, fields, inputs, scope, selected)
  const names = new Map(activities.map((item) => [item.atividadeId, item.nome || 'Atividade']))
  const hasInputs = plan.metrics.length > 0
  const errors = new Map(plan.metrics.filter((metric) => metric.error).map((metric) => [metric.chave, metric.error]))

  return <details className="quick-prescription" onToggle={(event) => setOpened(event.currentTarget.open)}>
    <summary>Prescrição rápida</summary>
    <fieldset disabled={disabled} className="quick-prescription-content">
      <legend className="visually-hidden">Metas compartilhadas</legend>
      {opened && modalityId && <PrescriptionProfiles key={modalityId} modalityId={modalityId} inputs={inputs}
        onSelect={(entradas) => patchOptions({ entradas, escopo: 'pending', selecionadas: [] })} />}
      {fields.length ? <div className="program-prescription-fields">
        {fields.map(({ chave, tipo, unidade }) => <div className="training-program-field" key={chave}>
          <label htmlFor={`quick-meta-${chave}`}>{METRICAS_ATIVIDADE[chave].label}{['s', 'm'].includes(unidade) ? ` (${UNIDADES_ATIVIDADE[unidade]})` : ''}</label>
          <input id={`quick-meta-${chave}`} inputMode={tipo === 'decimal' ? 'decimal' : 'numeric'} value={inputs[chave] ?? ''}
            aria-invalid={errors.has(chave) || undefined} aria-describedby={errors.has(chave) ? `quick-error-${chave}` : undefined}
            onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault() }}
            onChange={(event) => patchOptions({ entradas: { ...inputs, [chave]: event.target.value } })} />
          {errors.has(chave) && <span className="training-program-field__error" id={`quick-error-${chave}`}>{errors.get(chave)}</span>}
        </div>)}
      </div> : <p className="training-program-field__hint" role="status">Aguardando métricas compartilháveis. Se o carregamento falhar, tente novamente no exercício.</p>}
      <div className="training-program-field quick-prescription-scope">
        <label htmlFor="quick-prescription-scope">Aplicar a</label>
        <select id="quick-prescription-scope" value={scope} onChange={(event) => patchOptions({ escopo: event.target.value })}>
          <option value="pending">Preencher lacunas compatíveis</option>
          <option value="all">Todos os exercícios compatíveis</option>
          <option value="selected">Exercícios selecionados</option>
        </select>
      </div>
      {scope === 'selected' && <fieldset className="quick-prescription-targets">
        <legend>Escolher exercícios</legend>
        <div className="program-prescription-actions">
          <button type="button" className="secondary-button compact-button" onClick={() => patchOptions({ selecionadas: [...names.keys()] })}>Selecionar todos</button>
          <button type="button" className="secondary-button compact-button" onClick={() => patchOptions({ selecionadas: [] })}>Desmarcar todos</button>
        </div>
        {activities.map(({ atividadeId }) => <label key={atividadeId}>
          <input type="checkbox" checked={selected.has(atividadeId)} onChange={(event) => {
            const next = new Set(selected)
            if (event.target.checked) next.add(atividadeId)
            else next.delete(atividadeId)
            patchOptions({ selecionadas: [...next] })
          }} /> {names.get(atividadeId)}
        </label>)}
      </fieldset>}
      {hasInputs && <>
        <p className="quick-prescription-summary" role="status">
          {plan.updates.length} {plan.updates.length === 1 ? 'exercício receberá' : 'exercícios receberão'} metas.
          {plan.incompatible > 0 && ` ${plan.incompatible} sem valor compatível ou com métricas indisponíveis.`}
          {plan.replaced > 0 && ` ${plan.replaced} terão valores substituídos.`}
        </p>
        <ul className="quick-prescription-impact">
          {plan.metrics.filter((metric) => !metric.error).map(({ chave, targets, replacements }) => <li key={chave}>
            <details>
              <summary>{METRICAS_ATIVIDADE[chave].label} {inputs[chave]} · {targets.length} {targets.length === 1 ? 'exercício' : 'exercícios'}</summary>
              <p>{targets.length ? targets.map((id) => names.get(id)).join(', ') : 'Nenhum campo elegível para este valor.'}</p>
              {replacements.length > 0 && <p>Substituições · {replacements.map(({ id, before }) => names.get(id) + ' ' + before + ' → ' + inputs[chave]).join(', ')}</p>}
            </details>
          </li>)}
        </ul>
      </>}
      <button type="button" className="primary-button quick-prescription-apply" disabled={!plan.updates.length || plan.metrics.some((metric) => metric.invalid)}
        onClick={() => onApply(plan.updates)}>
        {plan.replaced > 0 ? `Confirmar substituição e aplicar a ${plan.updates.length}` : `Aplicar a ${plan.updates.length} ${plan.updates.length === 1 ? 'exercício' : 'exercícios'}`}
      </button>
    </fieldset>
  </details>
}
