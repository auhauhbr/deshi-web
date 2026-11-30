import { METRICAS_ATIVIDADE, validarValoresAtividade } from '../../utils/metricas-atividade.js'

export function prescriptionInputs(activity) {
  return activity.entradas ?? Object.fromEntries(Object.entries(activity.valores ?? {}).map(([key, value]) => [key, String(value)]))
}

export function prescriptionSummary(activity) {
  const entries = Object.entries(prescriptionInputs(activity)).filter(([key, value]) => value.trim() && Object.hasOwn(METRICAS_ATIVIDADE, key))
  return entries.map(([key, value]) => {
    const metric = METRICAS_ATIVIDADE[key]
    return `${metric.label} ${value}${['kg', 'm', 's'].includes(metric.unidade) ? ' ' + metric.unidade : ''}`
  }).join(' · ')
}

export function retiredPrescriptionKeys(activity, definition, includeStored = false) {
  if ((!activity.importada && !includeStored) || !definition?.campos) return []
  const keys = new Set(definition.campos.map(({ chave }) => chave))
  return Object.entries(prescriptionInputs(activity)).filter(([key, value]) => value.trim() && !keys.has(key)).map(([key]) => key)
}

export function reviewPrescription(activity, definition, { partial = false } = {}) {
  const edited = activity.entradas !== undefined || activity.revisar
  const entries = prescriptionInputs(activity)
  const hasValues = Object.values(entries).some((value) => value.trim())
  const hasReviews = Boolean(activity.revisoesImportacao?.length)
  if (partial && !hasValues && !hasReviews) return { state: 'pending', label: 'Metas em aberto', valores: {} }
  if (!edited && activity.valores === undefined) return { state: 'legacy', label: 'Sem metas registradas' }
  if (!definition?.campos) {
    if (!edited && !partial) return { state: 'unverified', label: 'Metas salvas · revisão necessária', valores: activity.valores }
    return { state: 'waiting', label: definition?.error ? 'Revisão necessária' : 'Carregando métricas…', blocking: true }
  }
  const { errors, valores } = validarValoresAtividade(definition.campos, entries)
  const suppliedErrors = Object.fromEntries(Object.entries(errors).filter(([key]) => entries[key]?.trim()))
  const invalid = Object.keys(suppliedErrors).length > 0
  if (invalid) return { state: 'invalid', label: 'Valores inválidos', blocking: true, errors: partial ? suppliedErrors : errors }
  if (activity.revisoesImportacao?.length || retiredPrescriptionKeys(activity, definition, partial).length) {
    return { state: 'pending', label: 'Metas importadas em revisão', blocking: true, errors: partial ? suppliedErrors : errors }
  }
  if (partial && Object.keys(errors).length) return { state: 'pending', label: 'Metas parciais', valores }
  if (Object.keys(errors).length || (activity.revisar && activity.entradas === undefined)) {
    return { state: 'pending', label: suggestionInputs(activity, definition) ? 'Sugestão disponível' : 'Metas pendentes', blocking: true, errors }
  }
  return { state: 'defined', label: 'Metas definidas', valores }
}

export function suggestionInputs(activity, definition, { collective = false } = {}) {
  if (!definition?.sugestao) return null
  const entries = prescriptionInputs(activity)
  const fields = definition.campos.filter(({ chave }) => !entries[chave]?.trim() && definition.sugestao[chave]?.trim() &&
    !activity.metasRemovidas?.includes(chave) && !activity.revisoesImportacao?.some((review) => review.chave === chave) &&
    !(collective && activity.importada && chave === 'cargaKg'))
  if (!fields.length) return null
  return { ...entries, ...Object.fromEntries(fields.map(({ chave }) => [chave, definition.sugestao[chave]])) }
}

export function bulkFields(activities, definitions) {
  const fields = new Map()
  for (const { atividadeId } of activities) {
    for (const field of definitions[atividadeId]?.campos ?? []) {
      if (field.chave !== 'cargaKg' && !fields.has(field.chave)) fields.set(field.chave, field)
    }
  }
  return [...fields.values()]
}

export function sharedProfileValues(inputs) {
  const keys = Object.keys(inputs).filter(key => key !== 'cargaKg' && Object.hasOwn(METRICAS_ATIVIDADE, key) && inputs[key]?.trim())
  const fields = keys.map(chave => ({ chave, ...METRICAS_ATIVIDADE[chave] }))
  const { errors, valores } = validarValoresAtividade(fields, inputs)
  return keys.length && !Object.keys(errors).length ? valores : null
}

export function planBulkPrescriptions(activities, definitions, fields, inputs, scope, selectedIds) {
  const submitted = fields.filter(({ chave }) => chave !== 'cargaKg' && inputs[chave]?.trim())
  const metrics = submitted.map(({ chave, tipo, unidade }) => {
    const { errors } = validarValoresAtividade([{ chave, tipo, unidade, min: METRICAS_ATIVIDADE[chave].min }], inputs)
    const accepted = activities.some(({ atividadeId }) => definitions[atividadeId]?.campos?.some((field) =>
      field.chave === chave && field.tipo === tipo && field.unidade === unidade &&
      Object.hasOwn(validarValoresAtividade([field], inputs).valores, chave)))
    return {
      chave, tipo, unidade, error: errors[chave] || (!accepted ? 'Valor sem destino compatível neste programa.' : undefined),
      invalid: Boolean(errors[chave]), targets: [], replacements: [],
    }
  })
  const updates = []
  let incompatible = 0

  for (const activity of activities) {
    const id = activity.atividadeId
    if (scope === 'selected' && !selectedIds.has(id)) continue
    const definition = definitions[id]
    const current = prescriptionInputs(activity)
    const entries = { ...current }
    let compatible = false
    let replaced = false

    for (const metric of metrics) {
      const { chave, tipo, unidade } = metric
      if (metric.error) continue
      const field = definition?.campos?.find((candidate) => candidate.chave === chave)
      if (!field || field.tipo !== tipo || field.unidade !== unidade) continue
      const next = validarValoresAtividade([field], inputs)
      if (!Object.hasOwn(next.valores, chave)) continue
      compatible = true
      const isFilled = Boolean(current[chave]?.trim())
      if (scope === 'pending' && (isFilled || activity.metasRemovidas?.includes(chave) || activity.revisoesImportacao?.some((review) => review.chave === chave))) continue
      if (isFilled) {
        const before = validarValoresAtividade([field], current).valores[chave]
        if (before === next.valores[chave]) continue
        metric.replacements.push({ id, before: current[chave] })
        replaced = true
      }
      entries[chave] = inputs[chave].trim()
      metric.targets.push(id)
    }
    if (submitted.length && !compatible) incompatible++
    if (Object.keys(entries).some((key) => entries[key] !== current[key])) {
      updates.push({ id, entries, replaced })
    }
  }
  return { updates, metrics, incompatible, replaced: updates.filter((update) => update.replaced).length }
}

export function prescriptionUndo(activity, next) {
  const current = prescriptionInputs(activity)
  const applied = Object.fromEntries(Object.entries(next).filter(([key, value]) => current[key] !== value))
  return { atividadeId: activity.atividadeId, entradas: activity.entradas, aplicados: applied }
}

export function restorePrescriptionInputs(activity, previous) {
  const { entradas: _previousInputs, ...rest } = activity
  const original = previous.entradas ?? prescriptionInputs(rest)
  const entradas = { ...prescriptionInputs(activity) }
  for (const [key, value] of Object.entries(previous.aplicados ?? {})) {
    if (entradas[key] !== value) continue
    if (Object.hasOwn(original, key)) entradas[key] = original[key]
    else delete entradas[key]
  }
  const unchanged = Object.keys(entradas).length === Object.keys(original).length &&
    Object.entries(entradas).every(([key, value]) => value === original[key])
  return previous.entradas === undefined && unchanged ? rest : { ...rest, entradas }
}
