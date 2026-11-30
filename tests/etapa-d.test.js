import assert from 'node:assert/strict'
import test from 'node:test'
import { activityMetrics, compareSessions, distributionFor, evolutionFor, periodParams, sessionMetrics, sessionStatus } from '../src/pages/Reports/reportMetrics.js'
import { METRICAS_ATIVIDADE } from '../src/utils/metricas-atividade.js'

const fields = (...keys) => keys.map(chave => ({ chave, ...METRICAS_ATIVIDADE[chave], obrigatorio: true }))
const act = (options = {}) => ({
  activityId: 'a', nome: 'Agachamento livre', order: 1, status: 'COMPLETED',
  fieldSnapshot: fields('series', 'repeticoes', 'cargaKg', 'descansoSegundos'),
  prescribed: { series: 3, repeticoes: 8, cargaKg: 99, descansoSegundos: 90 },
  execution: { series: [
    { number: 1, values: { repeticoes: 10, cargaKg: 40 }, restMs: 70000, restEndedAt: '2026-01-01T13:01:10Z', restRecommendedSeconds: 90 },
    { number: 2, values: { repeticoes: 12 }, restMs: 110000, restEndedAt: '2026-01-01T13:03:00Z', restRecommendedSeconds: 90 },
    { number: 3, values: { repeticoes: 10, cargaKg: 0 }, restRecommendedSeconds: 90 },
  ] },
  ...options,
})
const session = (id, activities = [act()], more = {}) => ({
  id: String(id), studentId: 's', professionalId: 'p', programId: 'x', programVersion: 1, modalityId: 'gym', status: 'COMPLETED',
  startedAt: '2026-01-0' + id + 'T13:00:00Z', finishedAt: '2026-01-0' + id + 'T13:10:00Z', activities,
  timing: { elapsedMs: 600000, coverage: 'intervals', distribution: {
    activeMs: 200000, restMs: 180000, generalPauseMs: 30000, activityPauseMs: 40000, transitionMs: 40000, unclassifiedMs: 110000,
  } },
  ...more,
})

test('volume usa pares realizados, preserva zero e sinaliza cobertura parcial', () => {
  const result = sessionMetrics(session(1))
  assert.deepEqual(result.metrics.volume, { value: 400, measured: 2, possible: 3 })
  assert.equal(result.metrics.repeticoes.value, 32)
  assert.deepEqual(result.goals.repeticoes, { actual: 32, target: 24, partial: false })
  assert.equal(activityMetrics(act()).stats.averageRest.value, 90000)
  assert.equal(activityMetrics(act()).rows.at(-1).rest, undefined)
  assert.equal(activityMetrics(act()).rows.at(-1).targetRest, undefined)
})

test('tempos exclusivos preservam a soma e o legado parcial não desenha distribuição', () => {
  const row = session(1)
  assert.equal(distributionFor(row).find(item => item.key === 'pauseMs').value, 70000)
  assert.equal(distributionFor(row).reduce((sum, item) => sum + item.value, 0), 600000)
  assert.equal(distributionFor({ ...row, timing: { ...row.timing, elapsedMs: 1000 } }), null)
  assert.equal(distributionFor({ ...row, timing: { ...row.timing, coverage: 'legacy-partial' } }), null)
  const legacyActivity = { ...act(), execution: { values: { repeticoes: 8, cargaKg: 40 } } }
  assert.equal(activityMetrics(legacyActivity).stats.volume, undefined)
  assert.equal(activityMetrics({ ...act(), execution: { series: [{ values: { repeticoes: 8 }, restMs: 30000 }] } }).stats.averageRest, undefined)
  assert.equal(sessionMetrics({ status: 'COMPLETED', activities: [] }).metrics.elapsedMs, undefined)
})

test('comparações respeitam versão, estrutura, aluno e definições históricas', () => {
  assert.equal(compareSessions(session(2), session(1)).structure, true)
  const other = session(2, [act({ prescribed: { series: 2, repeticoes: 8 }, execution: { series: [{ values: { repeticoes: 8, cargaKg: 40 } }] } })], { programVersion: 2 })
  const compared = compareSessions(other, session(1))
  assert.equal(compared.versionChanged, true)
  assert.equal(compared.structure, false)
  assert.ok(compared.rows.every(row => ['elapsedMs', 'activeMs', 'restMs'].includes(row.key)))
  assert.equal(compareSessions(session(2), session(1, [act()], { studentId: 'other' })), null)
  const changedUnit = act({ fieldSnapshot: [...fields('series', 'repeticoes'), { chave: 'cargaKg', tipo: 'decimal', unidade: 'lb' }] })
  assert.equal(activityMetrics(changedUnit).stats.volume, undefined)
  assert.equal(compareSessions(session(2, [changedUnit]), session(1)).activities.length, 0)
})

test('modalidades mostram apenas métricas registradas e ritmo usa a distância e o tempo da mesma unidade', () => {
  const swim = {
    activityId: 'swim', fieldSnapshot: fields('distanciaMetros'), execution: { unit: {
      status: 'COMPLETED', values: { distanciaMetros: 25 }, durationMs: 30000,
      startedAt: '2026-01-01T13:00:00Z', executedAt: '2026-01-01T13:00:30Z',
    } },
  }
  const stats = activityMetrics(swim).stats
  assert.equal(stats.pace.value, 120000)
  assert.equal(stats.series, undefined)
  assert.equal(stats.volume, undefined)
  assert.equal(sessionMetrics(session(1, [swim])).goals.distanciaMetros, undefined)
  assert.equal(sessionStatus(session(1, [act({ status: 'PENDING' })])).key, 'partial')
  assert.equal(sessionStatus(session(1, [act()], { status: 'INTERRUPTED' })).key, 'interrupted')
})

test('evolução mantém lacunas e vincula cada ponto à própria sessão', () => {
  const full = act({ prescribed: { series: 1, repeticoes: 8 }, execution: { series: [{ values: { cargaKg: 0, repeticoes: 8 } }] } })
  const later = { ...full, execution: { series: [{ values: { cargaKg: 45, repeticoes: 8 } }] } }
  const points = evolutionFor([session(3, [later]), session(1, [full]), session(2, [act({ execution: undefined })])], 'a', 'maxLoad')
  assert.deepEqual(points.map(({ id, value, connect }) => [id, value, connect]), [['1', 0, false], ['2', undefined, false], ['3', 45, false]])
  assert.equal(periodParams('2026-01-03', '2026-01-02'), null)
  assert.equal(Date.parse(periodParams('2026-01-04', '2026-01-04').to) - Date.parse(periodParams('2026-01-04', '2026-01-04').from), 86400000)
})
