import { METRICAS_ATIVIDADE, UNIDADES_ATIVIDADE } from '../../utils/metricas-atividade.js'

export const executionFieldLabel = ({ chave, unidade }) => {
  if (chave === 'repeticoes') return 'Repetições realizadas'
  if (chave === 'cargaKg') return 'Carga utilizada (kg)'
  const measures = ['s', 'm'].includes(unidade) ? ' (' + UNIDADES_ATIVIDADE[unidade] + ')' : ''
  return METRICAS_ATIVIDADE[chave].label + measures
}

export function executionPlan(fields, prescribed = {}) {
  const keys = new Set(fields.map(({ chave }) => chave))
  const round = keys.has('rounds') || keys.has('duracaoRoundSegundos')
  const counted = round || keys.has('series')
  const counter = round ? 'rounds' : 'series'
  const count = counted ? Math.max(1, Number(prescribed[counter]) || 1) : 1
  const roundTarget = round && keys.has('duracaoRoundSegundos') ? Number(prescribed.duracaoRoundSegundos) || 0 : 0
  const inputFields = fields.filter(({ chave }) => !['series', 'rounds'].includes(chave) && !(roundTarget && chave === 'duracaoRoundSegundos'))
  return { counted, round, counter, count, roundTarget, inputFields, restTarget: keys.has('descansoSegundos') ? Number(prescribed.descansoSegundos) || 0 : 0 }
}

export function executionSummary(values = {}) {
  return Object.entries(values ?? {}).map(([key, value]) => {
    const metric = Object.hasOwn(METRICAS_ATIVIDADE, key) ? METRICAS_ATIVIDADE[key] : null
    const unit = ['s', 'm', 'kg'].includes(metric?.unidade) ? ' ' + UNIDADES_ATIVIDADE[metric.unidade] : ''
    return `${metric?.label ?? key}: ${value}${unit}`
  })
}

export function recordedExecution(activity) {
  const execution = activity.execution
  const sets = execution?.series ?? []
  const values = { ...(execution?.values ?? activity.executionValues) }
  if (sets.length > 0) {
    if (Object.hasOwn(values, 'duracaoRoundSegundos') || Object.hasOwn(activity.prescribed ?? {}, 'rounds')) values.rounds = sets.length
    else values.series = sets.length
  }
  return values
}
