import { METRICAS_ATIVIDADE } from '../../utils/metricas-atividade.js'

export const terminalSession = (session) => ['COMPLETED', 'INTERRUPTED'].includes(session?.status)
export const timeValue = (value) => value ? new Date(value).getTime() : NaN
export const amount = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0
const add = (values) => values.reduce((sum, value) => sum + value, 0)
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })
const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export const MODALITIES = ['Musculação', 'Yoga', 'Muay Thai', 'Boxe', 'Tênis', 'Natação', 'CrossFit']
  .map((label, index) => ({ label, id: 'd1b10e90-8d5c-4ad3-9d68-00000000000' + (index + 1) }))
export const modalityLabel = (id) => MODALITIES.find((item) => item.id === id)?.label
export const formatDate = (stamp) => Number.isFinite(timeValue(stamp)) ? dateFormat.format(new Date(stamp)) : 'Indisponível'
export const number = (value) => Number.isFinite(value) ? numberFormat.format(value) : '—'
export function duration(value) {
  if (!amount(value)) return '—'
  if (value > 0 && value < 1000) return '< 1 s'
  const seconds = Math.round(value / 1000)
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  return parts.map((part, index) => part ? part + [' h', ' min', ' s'][index] : '').filter(Boolean).join(' ') || '0 s'
}

export const DISTRIBUTION = [
  ['activeMs', 'Execução', 'active'], ['restMs', 'Descanso', 'rest'],
  ['pauseMs', 'Pausas', 'pause'], ['transitionMs', 'Transições', 'transition'],
  ['unclassifiedMs', 'Tempo não classificado', 'unknown'],
]
export const TIME_LABELS = { generalPauseMs: 'Pausa geral', activityPauseMs: 'Pausa da atividade', ...Object.fromEntries(DISTRIBUTION.map(([key, label]) => [key, label])) }
export const DISPLAY = {
  elapsedMs: { label: 'Tempo total', format: duration, unit: 'tempo' },
  activeMs: { label: 'Execução efetiva', format: duration, unit: 'tempo' },
  restMs: { label: 'Descanso total', format: duration, unit: 'tempo' },
  activities: { label: 'Atividades concluídas', format: number, unit: 'atividades' },
  series: { label: 'Séries realizadas', format: number, unit: 'séries' },
  rounds: { label: 'Rounds realizados', format: number, unit: 'rounds' },
  repeticoes: { label: 'Repetições realizadas', format: number, unit: 'repetições' },
  quantidade: { label: 'Quantidade realizada', format: number, unit: 'unidades' },
  distanciaMetros: { label: 'Distância registrada', format: (value) => number(value) + ' m', unit: 'm' },
  duracaoSegundos: { label: 'Duração registrada', format: (value) => duration(value * 1000), unit: 's' },
  duracaoRoundSegundos: { label: 'Duração registrada dos rounds', format: (value) => duration(value * 1000), unit: 's' },
  volume: { label: 'Volume registrado', format: (value) => number(value) + ' kg × rep', unit: 'kg × rep' },
  maxLoad: { label: 'Maior carga registrada', format: (value) => number(value) + ' kg', unit: 'kg' },
  averageRest: { label: 'Descanso médio registrado', format: duration, unit: 'tempo' },
  pace: { label: 'Ritmo registrado', format: (value) => duration(value) + ' / 100 m', unit: 'tempo / 100 m' },
}

const sumKeys = ['repeticoes', 'quantidade', 'distanciaMetros', 'duracaoSegundos', 'duracaoRoundSegundos']
const measureKeys = [...sumKeys, 'cargaKg']

export function compatibleMetric(activity, key) {
  if (!Object.hasOwn(METRICAS_ATIVIDADE, key)) return false
  if (!Array.isArray(activity.fieldSnapshot)) return true
  const historical = activity.fieldSnapshot.find((field) => field.chave === key)
  const canonical = METRICAS_ATIVIDADE[key]
  return historical?.tipo === canonical.tipo && (historical.unidade ?? canonical.unidade) === canonical.unidade
}

function recorded(activity, values, key) {
  const value = values?.[key]
  const metric = METRICAS_ATIVIDADE[key]
  return compatibleMetric(activity, key) && amount(value) && value >= metric.min &&
    (metric.tipo === 'decimal' || Number.isSafeInteger(value)) ? value : undefined
}

function stat(values, possible, reduce = add) {
  return values.length ? { value: reduce(values), measured: values.length, possible: Math.max(values.length, possible) } : undefined
}

export function activityMetrics(activity) {
  const units = Array.isArray(activity.execution?.series) ? activity.execution.series :
    activity.execution?.unit ? [activity.execution.unit] : []
  const kind = activity.timing?.unitKind ?? (activity.execution?.unit ? 'continuous' :
    Object.hasOwn(activity.prescribed ?? {}, 'rounds') || units.some((unit) => Object.hasOwn(unit.values ?? {}, 'duracaoRoundSegundos')) ? 'round' :
      Array.isArray(activity.execution?.series) || Object.hasOwn(activity.prescribed ?? {}, 'series') ? 'series' : undefined)
  const plan = activity.timing?.plannedUnits ?? (kind === 'round' ? recorded(activity, activity.prescribed, 'rounds') :
    kind === 'series' ? recorded(activity, activity.prescribed, 'series') : kind === 'continuous' ? 1 : undefined)
  const performed = activity.timing?.performedUnits ?? (units.length || Array.isArray(activity.execution?.series) ? units.length : undefined)
  const expected = Math.max(units.length, amount(plan) ? plan : 0)
  const rows = units.map((unit, index) => {
    const values = Object.fromEntries(measureKeys.map(key => [key, recorded(activity, unit.values, key)]).filter(([, value]) => value !== undefined))
    // No contrato anterior, restMs podia pertencer à unidade anterior. Só o encerramento identifica descanso posterior.
    const rest = unit.restEndedAt && amount(unit.restMs) ? unit.restMs : undefined
    const targetRest = compatibleMetric(activity, 'descansoSegundos') && (rest !== undefined || plan !== undefined && index + 1 < plan)
      ? unit.restRecommendedSeconds ?? recorded(activity, activity.prescribed, 'descansoSegundos') : undefined
    return { number: unit.number ?? index + 1, values, rest, targetRest, durationMs: amount(unit.durationMs) ? unit.durationMs : undefined,
      pauseMs: amount(unit.pauseMs) ? unit.pauseMs : undefined, executedAt: unit.executedAt }
  })
  const stats = {}
  for (const key of sumKeys) {
    const values = rows.map(row => row.values[key]).filter(amount)
    const result = stat(values, expected)
    if (result) stats[key] = result
  }
  if (amount(performed) && ['round', 'series'].includes(kind)) {
    stats[kind === 'round' ? 'rounds' : 'series'] = { value: performed, measured: 1, possible: 1 }
  }
  const pairs = rows.filter(({ values }) => amount(values.cargaKg) && amount(values.repeticoes))
  const volume = stat(pairs.map(({ values }) => values.cargaKg * values.repeticoes).filter(amount), expected)
  const maxLoad = stat(rows.map(({ values }) => values.cargaKg).filter(amount), expected, (values) => Math.max(...values))
  const averageRest = stat(rows.map(row => row.rest).filter(amount),
    Math.max(plan === undefined ? Math.max(0, rows.length - 1) : Math.max(0, plan - 1), 0),
    values => add(values) / values.length)
  if (volume) stats.volume = volume
  if (maxLoad) stats.maxLoad = maxLoad
  if (averageRest) stats.averageRest = averageRest

  const pairedPace = units.flatMap((unit, index) => {
    const row = rows[index]
    return unit.status === 'COMPLETED' && Number.isFinite(timeValue(unit.startedAt)) && Number.isFinite(timeValue(unit.executedAt)) &&
      row.values.distanciaMetros > 0 && row.durationMs > 0 ? [row] : []
  })
  if (pairedPace.length) stats.pace = {
    value: 100 * add(pairedPace.map(row => row.durationMs)) / add(pairedPace.map(row => row.values.distanciaMetros)),
    measured: pairedPace.length, possible: expected,
  }

  const targets = {}
  for (const key of sumKeys) {
    const perUnit = recorded(activity, activity.prescribed, key)
    if (perUnit !== undefined && amount(plan)) targets[key] = perUnit * plan
  }
  if (amount(plan) && ['round', 'series'].includes(kind)) targets[kind === 'round' ? 'rounds' : 'series'] = plan

  const observed = activity.timing
  if (observed?.coverage === 'intervals' && amount(observed.activeMs)) stats.activeMs = { value: observed.activeMs, measured: 1, possible: 1 }
  if (observed?.coverage === 'intervals' && amount(observed.restMs)) stats.restMs = { value: observed.restMs, measured: 1, possible: 1 }
  return { activity, kind, plan, performed, rows, stats, targets, expected }
}

export function distributionFor(session) {
  const timing = session.timing
  const raw = timing?.distribution
  const keys = ['generalPauseMs', 'activityPauseMs', 'activeMs', 'restMs', 'transitionMs', 'unclassifiedMs']
  // O contrato da Etapa C já resolveu as sobreposições. Um agregado legado não indica onde a pausa ocorreu.
  if (timing?.coverage !== 'intervals' || !amount(timing.elapsedMs) || !keys.every(key => amount(raw?.[key])) ||
    Math.abs(add(keys.map(key => raw[key])) - timing.elapsedMs) > 0.5) return null
  return DISTRIBUTION.map(([key, label, tone]) => ({
    key, label, tone, value: key === 'pauseMs' ? raw.generalPauseMs + raw.activityPauseMs : raw[key],
  }))
}

export function sessionStatus(session) {
  if (session.status === 'INTERRUPTED') return { key: 'interrupted', label: 'Sessão interrompida' }
  if (session.status === 'COMPLETED') {
    const full = Array.isArray(session.activities) && session.activities.length > 0 && session.activities.every(activity => activity.status === 'COMPLETED')
    return { key: full ? 'complete' : 'partial', label: full ? 'Sessão completa' : 'Sessão encerrada com pendências' }
  }
  return { key: 'open', label: session.status === 'PAUSED' ? 'Sessão pausada' : 'Sessão em andamento' }
}

export function sessionMetrics(session) {
  const activities = [...(session.activities ?? [])].sort((a, b) => a.order - b.order).map(activityMetrics)
  const elapsed = timeValue(session.finishedAt) - timeValue(session.startedAt)
  const distribution = distributionFor(session)
  const metrics = {}
  const goals = {}
  const set = (key, value) => { if (amount(value)) metrics[key] = { value, measured: 1, possible: 1 } }
  set('elapsedMs', amount(session.timing?.elapsedMs) ? session.timing.elapsedMs : elapsed)
  set('activeMs', distribution?.find(item => item.key === 'activeMs' &&
    (item.value > 0 || activities.some(activity => activity.stats.activeMs)))?.value)
  set('restMs', distribution?.find(item => item.key === 'restMs' &&
    (item.value > 0 || activities.some(activity => activity.rows.some(row => amount(row.rest)))))?.value)
  if (activities.length) {
    set('activities', activities.filter(({ activity }) => activity.status === 'COMPLETED').length)
    goals.activities = { actual: metrics.activities.value, target: activities.length }
  }
  for (const key of [...sumKeys, 'series', 'rounds', 'volume']) {
    const applicable = ({ activity, stats, targets, expected }) => stats[key] || targets[key] !== undefined ||
      expected > 0 && sumKeys.includes(key) && Array.isArray(activity.fieldSnapshot) && compatibleMetric(activity, key) ||
      key === 'volume' && expected > 0 && compatibleMetric(activity, 'cargaKg') && compatibleMetric(activity, 'repeticoes') &&
        (Array.isArray(activity.fieldSnapshot) || amount(activity.prescribed?.cargaKg) && amount(activity.prescribed?.repeticoes))
    const included = activities.filter(applicable)
    const values = included.map(({ stats }) => stats[key]).filter(Boolean)
    if (values.length) metrics[key] = { value: add(values.map(item => item.value)), measured: add(values.map(item => item.measured)),
      possible: add(included.map(({ stats, expected }) => stats[key]?.possible ?? (['series', 'rounds'].includes(key) ? 1 : expected))) }
    const targeted = included.filter(({ targets }) => amount(targets[key]))
    if (targeted.length) {
      const actual = targeted.flatMap(({ stats }) => stats[key] ? [stats[key]] : [])
      const missing = actual.length < targeted.length || actual.some(item => item.measured < item.possible)
      goals[key] = { target: add(targeted.map(({ targets }) => targets[key])),
        ...(actual.length && { actual: add(actual.map(item => item.value)) }), partial: missing }
    }
  }
  return { activities, metrics, goals, distribution, status: sessionStatus(session) }
}

function signature(activity) {
  if (!Array.isArray(activity.fieldSnapshot) || !activity.fieldSnapshot.length) return null
  const fields = activity.fieldSnapshot.map(({ chave, tipo, unidade, obrigatorio, min, max }) =>
    [chave, tipo, unidade ?? METRICAS_ATIVIDADE[chave]?.unidade, obrigatorio, min ?? METRICAS_ATIVIDADE[chave]?.min, max]).sort((a, b) => a[0].localeCompare(b[0]))
  return JSON.stringify(fields)
}

export function compareSessions(current, reference) {
  if (current.id === reference.id || !terminalSession(current) || !terminalSession(reference) ||
    (current.studentId && reference.studentId && current.studentId !== reference.studentId) ||
    (current.professionalId && reference.professionalId && current.professionalId !== reference.professionalId)) return null
  const now = sessionMetrics(current)
  const before = sessionMetrics(reference)
  const candidates = new Map(before.activities.map(item => [item.activity.activityId, item]))
  const matches = now.activities.flatMap(item => {
    const old = candidates.get(item.activity.activityId)
    const format = signature(item.activity)
    return old && format && format === signature(old.activity) && item.kind === old.kind ? [{ current: item, reference: old }] : []
  })
  const structure = Boolean(current.modalityId && current.modalityId === reference.modalityId &&
    matches.length && matches.length === now.activities.length && matches.length === before.activities.length &&
    matches.every(({ current: a, reference: b }) => a.activity.order === b.activity.order && a.plan !== undefined && a.plan === b.plan))
  const rows = (a, b, fields) => fields.flatMap(key => {
    const current = a[key], previous = b[key]
    return current && previous && current.measured === current.possible && previous.measured === previous.possible ?
      [{ key, current: current.value, reference: previous.value, difference: current.value - previous.value }] : []
  })
  return { structure, versionChanged: current.programId === reference.programId &&
    current.programVersion !== undefined && reference.programVersion !== undefined && current.programVersion !== reference.programVersion,
  rows: rows(now.metrics, before.metrics, structure ? Object.keys(DISPLAY) : ['elapsedMs', 'activeMs', 'restMs']),
  activities: matches.map(pair => ({
    id: pair.current.activity.activityId, name: pair.current.activity.nome || pair.reference.activity.nome || 'Atividade',
    rows: rows(pair.current.stats, pair.reference.stats, pair.current.plan === pair.reference.plan && pair.current.plan !== undefined ?
      Object.keys(DISPLAY) : ['maxLoad', 'averageRest'])
  })).filter(item => item.rows.length) }
}

export function evolutionFor(sessions, activityId, metric) {
  const ordered = sessions.filter(terminalSession).sort((a, b) => timeValue(a.startedAt) - timeValue(b.startedAt))
  let previousKey
  let previousComplete = false
  return ordered.flatMap(session => {
    const activity = session.activities?.find(item => item.activityId === activityId)
    if (!activity || !Number.isFinite(timeValue(session.startedAt))) return []
    const format = signature(activity)
    const measurements = activityMetrics(activity)
    const computed = measurements.stats[metric]
    const complete = computed && computed.measured === computed.possible
    const planSensitive = ['volume', ...sumKeys, 'series', 'rounds'].includes(metric)
    const comparisonKey = format && (!planSensitive || measurements.plan !== undefined) ?
      JSON.stringify([format, measurements.kind, planSensitive ? measurements.plan : null]) : null
    const connect = Boolean(comparisonKey && comparisonKey === previousKey && complete && previousComplete)
    previousKey = comparisonKey
    previousComplete = complete
    return [{ id: session.id, date: session.startedAt, value: computed?.value, partial: computed && !complete, connect }]
  })
}

export function periodParams(from, to) {
  if (from && to && from > to) return null
  const start = from && new Date(from + 'T00:00:00')
  const end = to && new Date(to + 'T00:00:00')
  if (start && Number.isNaN(start.getTime()) || end && Number.isNaN(end.getTime())) return null
  if (end) end.setDate(end.getDate() + 1)
  return { ...(start && { from: start.toISOString() }), ...(end && { to: end.toISOString() }) }
}

export function localDate(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export function initialFilters(days) {
  const start = new Date()
  if (days) start.setDate(start.getDate() - days + 1)
  return { from: days ? localDate(start) : '', to: '', modality: '', program: '' }
}

export function inModality(session, modality) {
  return !modality || (modality === 'unknown' ? !modalityLabel(session.modalityId) : session.modalityId === modality)
}

export const sessionHref = (id, professional) => (professional ? '/professional/sessions/' : '/sessions/') + encodeURIComponent(id)

export function activityStatus(activity) {
  return ({ COMPLETED: 'Concluída', INCOMPLETE: 'Incompleta', PENDING: 'Pendente', PAUSED: 'Pausada',
    RESTING: 'Em descanso', IN_PROGRESS: 'Em execução' })[activity.status] || 'Situação indisponível'
}
