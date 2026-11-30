import { useState } from 'react'
import DefinirInformacoes from '../ConfigurarAtividade/DefinirInformacoes.jsx'
import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE } from '../../utils/metricas-atividade.js'
import { prescriptionInputs, prescriptionSummary, retiredPrescriptionKeys, suggestionInputs } from './programPrescription.js'
import { importedValueIsValid } from './programImport.js'

const reviewReasons = {
  carga: 'Carga de origem para revisão individual',
  removido: 'Métrica ausente na definição atual',
  invalido: 'Valor incompatível com a definição atual',
  'sem-definicao': 'Valor de origem a conferir após definir as métricas',
}

export default function ProgramPrescription({ activity, definition, review, retry, disabled, showErrors, expanded, onToggle, onChange, onResolveImport, partial = false }) {
  const [touched, setTouched] = useState({})
  const id = activity.atividadeId
  const name = activity.nome || 'Atividade'
  const label = `Metas de ${name}`
  const entries = prescriptionInputs(activity)

  if (!definition?.campos) return <section className="program-prescription" id={`metas-${id}`} tabIndex={-1} aria-label={label}>
    {!definition ? <p className="training-program-field__hint">Carregando métricas…</p> : <>
      <p className="training-program-field__hint" role="status">{definition.error}</p>
      {definition.missingDefinition
        ? <DefinirInformacoes inline atividadeId={id} onDefined={retry} />
        : <button type="button" className="secondary-button compact-button" onClick={retry}>Recarregar métricas</button>}
    </>}
  </section>

  const { campos, sugestao } = definition
  const suggested = suggestionInputs(activity, definition)
  const newSuggestedValues = suggested && Object.fromEntries(Object.entries(sugestao).filter(([key, value]) => suggested[key] === value && suggested[key] !== entries[key]))
  const importedReviews = new Map((activity.revisoesImportacao ?? []).map((item) => [item.chave, item]))
  for (const chave of retiredPrescriptionKeys(activity, definition, partial)) {
    importedReviews.set(chave, { chave, valor: entries[chave], motivo: 'removido' })
  }
  const ordered = [...campos].sort((a, b) => Number(b.obrigatorio) - Number(a.obrigatorio))
  const visible = campos.length > 4 && !expanded ? ordered.slice(0, 2) : ordered

  return <section className="program-prescription" id={`metas-${id}`} tabIndex={-1} aria-label={label}>
    {activity.semMetasNaOrigem && <p className="training-program-field__hint">Origem sem prescrição explícita. {partial ? 'As metas do modelo podem ficar em aberto.' : 'Revise as metas deste programa.'}</p>}
    {importedReviews.size > 0 && <ul className="program-import-reviews" aria-label="Valores da origem para revisão">
      {[...importedReviews.values()].map(({ chave, valor, motivo }) => {
        const field = campos.find((item) => item.chave === chave)
        const metric = Object.hasOwn(METRICAS_ATIVIDADE, chave) ? METRICAS_ATIVIDADE[chave] : null
        const nextLabel = metric?.label ?? chave
        const canAccept = !entries[chave]?.trim() && importedValueIsValid(field, valor)
        return <li key={chave}>
          <span>{nextLabel}{valor !== undefined && ` ${valor}${chave === 'cargaKg' ? ' kg' : ''}`} · {reviewReasons[motivo]}</span>
          {canAccept && <button type="button" className="secondary-button compact-button" disabled={disabled}
            onClick={() => onResolveImport(chave, true)}>{chave === 'cargaKg' ? 'Aceitar carga de origem' : 'Aceitar valor de origem'}</button>}
          <button type="button" className="secondary-button compact-button" disabled={disabled}
            onClick={() => onResolveImport(chave, false)} aria-label={'Dispensar ' + nextLabel + ' da origem'}>Dispensar sugestão</button>
        </li>
      })}
    </ul>}
    <div className="program-prescription-fields">
      {visible.map(({ chave, tipo, obrigatorio, unidade, min, max }) => {
        const fieldId = `meta-${id}-${chave}`
        const error = (showErrors || touched[chave]) && review.errors?.[chave]
        return <div className="training-program-field" key={chave}>
          <label htmlFor={fieldId}>{METRICAS_ATIVIDADE[chave].label}{['kg', 'm', 's'].includes(unidade) ? ` (${UNIDADES_ATIVIDADE[unidade]})` : ''}{obrigatorio && !partial ? ' *' : ''}</label>
          <input id={fieldId} type={tipo === 'decimal' ? 'text' : 'number'} min={min ?? METRICAS_ATIVIDADE[chave].min} max={max}
            step={tipo === 'decimal' ? 'any' : 1} placeholder={obrigatorio && !partial ? undefined : 'Em aberto para o aluno'} inputMode={tipo === 'decimal' ? 'decimal' : 'numeric'} value={entries[chave] ?? ''}
            required={obrigatorio && !partial} disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? fieldId + '-erro' : undefined}
            onBlur={() => setTouched((current) => ({ ...current, [chave]: true }))}
            onChange={(event) => onChange({ ...entries, [chave]: event.target.value })} />
          {!error && chave === 'series' && entries[chave]?.trim() && <small className="training-program-field__hint">
            Meta de {entries[chave]} {entries[chave] === '1' ? 'série' : 'séries'}
          </small>}
          {error && <span className="training-program-field__error" id={fieldId + '-erro'}>{error}</span>}
        </div>
      })}
    </div>
    {newSuggestedValues && <p className="training-program-field__hint">Metas habituais: {prescriptionSummary({ entradas: newSuggestedValues })}</p>}
    <div className="program-prescription-actions">
      {campos.length > 4 && <button type="button" className="secondary-button compact-button" aria-expanded={expanded} onClick={onToggle}>
        {expanded ? 'Mostrar menos' : `Mais ${campos.length - visible.length} métricas`}
      </button>}
      {suggested && <button type="button" className="secondary-button compact-button" disabled={disabled}
        onClick={() => onChange(suggested)}>Usar minhas metas habituais</button>}
      {activity.revisar && !campos.some((campo) => campo.obrigatorio) && activity.entradas === undefined &&
        <button type="button" className="secondary-button compact-button" disabled={disabled} onClick={() => onChange({})}>Continuar sem metas</button>}
    </div>
  </section>
}
