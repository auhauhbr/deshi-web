import assert from 'node:assert/strict'
import test from 'node:test'
import { executionPlan, executionSummary, recordedExecution } from '../src/pages/Sessions/sessionExecution.js'
import { planBulkPrescriptions, restorePrescriptionInputs, sharedProfileValues } from '../src/pages/TrainingProgram/programPrescription.js'
import { METRICAS_ATIVIDADE } from '../src/utils/metricas-atividade.js'

const field = (chave, obrigatorio = false, limits = {}) => ({ chave, obrigatorio, ...METRICAS_ATIVIDADE[chave], ...limits })

test('as oito combinações do catálogo usam campos próprios e preservam séries e rounds', () => {
  const combinations = [
    ['series repeticoes cargaKg descansoSegundos', 'repeticoes cargaKg descansoSegundos', 'series'],
    ['duracaoSegundos', 'duracaoSegundos'],
    ['duracaoSegundos quantidade', 'duracaoSegundos quantidade'],
    ['rounds duracaoRoundSegundos descansoSegundos', 'descansoSegundos', 'rounds'],
    ['quantidade descansoSegundos', 'quantidade descansoSegundos'],
    ['quantidade duracaoSegundos descansoSegundos', 'quantidade duracaoSegundos descansoSegundos'],
    ['distanciaMetros quantidade descansoSegundos', 'distanciaMetros quantidade descansoSegundos'],
    ['series repeticoes descansoSegundos', 'repeticoes descansoSegundos', 'series'],
  ]
  for (const [definition, inputs, counted] of combinations) {
    const plan = executionPlan(definition.split(' ').map(key => field(key)), { series: 2, rounds: 3, duracaoRoundSegundos: 10 })
    assert.deepEqual(plan.inputFields.map(({ chave }) => chave), inputs.split(' '))
    assert.equal(plan.counted, Boolean(counted))
    if (counted) assert.equal(plan.counter, counted)
  }
  assert.equal(executionPlan([field('rounds'), field('duracaoRoundSegundos')], { rounds: 2 }).inputFields[0].chave, 'duracaoRoundSegundos')
  assert.deepEqual(executionSummary(recordedExecution({ execution: { values: { duracaoRoundSegundos: 3, descansoSegundos: 0 }, series: [{}, {}] } })), [
    'Duração do round: 3 s', 'Descanso: 0 s', 'Rounds: 2'
  ])
})

test('perfil aplica somente valores compatíveis e preserva zero, carga, limpezas e edições posteriores', () => {
  const fields = [field('series', true), field('descansoSegundos'), field('duracaoSegundos')]
  const defs = { a: { campos: [fields[0], fields[1], field('cargaKg')] }, b: { campos: fields.slice(0, 2) }, c: { campos: [fields[0], field('descansoSegundos', false, { max: 10 })] } }
  const items = [{ atividadeId: 'a', entradas: { series: '2', descansoSegundos: '', cargaKg: '0' } },
    { atividadeId: 'b', entradas: { series: '2', descansoSegundos: '0' } },
    { atividadeId: 'c', entradas: { series: '2' }, metasRemovidas: ['descansoSegundos'] }]
  const inputs = { descansoSegundos: '30', duracaoSegundos: '10', cargaKg: '99' }
  assert.deepEqual(sharedProfileValues(inputs), { descansoSegundos: 30, duracaoSegundos: 10 })
  assert.equal(sharedProfileValues({ cargaKg: '10' }), null)
  const plan = planBulkPrescriptions(items, defs, fields, inputs, 'pending', new Set())
  assert.deepEqual(plan.updates, [{ id: 'a', entries: { series: '2', descansoSegundos: '30', cargaKg: '0' }, replaced: false }])
  assert.equal(plan.metrics.find(metric => metric.chave === 'duracaoSegundos').invalid, false)
  const overwrite = planBulkPrescriptions(items, defs, fields, inputs, 'selected', new Set(['b']))
  assert.deepEqual(overwrite.metrics[0].replacements, [{ id: 'b', before: '0' }])
  const edited = { ...items[0], entradas: { ...plan.updates[0].entries, series: '5' } }
  assert.deepEqual(restorePrescriptionInputs(edited, { entradas: items[0].entradas, aplicados: { descansoSegundos: '30' } }).entradas,
    { series: '5', descansoSegundos: '', cargaKg: '0' })
})
