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

export function executionUnits(activity) {
  return activity.execution?.series ?? (activity.execution?.unit ? [activity.execution.unit] : [])
}

export function editableExecutionFields(fields) {
  return fields.filter(({ chave }) => !['series', 'rounds', 'descansoSegundos'].includes(chave))
}

export const measuredField = (field) => ['duracaoSegundos', 'duracaoRoundSegundos'].includes(field.chave) && field.obrigatorio

export function preparedExecution(activity, fields, latest, { correction = false } = {}) {
  const source = latest ? latest.values : activity.prescribed ?? {}
  return Object.fromEntries(fields.flatMap((field) => {
    if ((!correction && measuredField(field)) || !Object.hasOwn(source, field.chave)) return []
    return [[field.chave, String(source[field.chave])]]
  }))
}

export function measuredWindow(intervals = [], after, now, live) {
  return intervals.reduce((total, interval) => {
    const start = Math.max(after ? new Date(after).getTime() : -Infinity, new Date(interval.startedAt).getTime())
    const end = interval.endedAt ? new Date(interval.endedAt).getTime() : live ? now : start
    return total + (Number.isFinite(end - start) ? Math.max(0, end - start) : 0)
  }, 0)
}

export function clock(ms = 0) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  const hours = Math.floor(seconds / 3600)
  const parts = [Math.floor(seconds % 3600 / 60), seconds % 60]
  if (hours) parts.unshift(hours)
  return parts.map(value => String(value).padStart(2, '0')).join(':')
}
