import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bulkFields,
  planBulkPrescriptions,
  prescriptionUndo,
  restorePrescriptionInputs,
  reviewPrescription,
  suggestionInputs,
} from '../src/pages/TrainingProgram/programPrescription.js'

// Campos de Postura da árvore, Saudação ao sol e Supino reto no catálogo.
const duration = { chave: 'duracaoSegundos', tipo: 'duracao', unidade: 's', min: 1, max: 86400, obrigatorio: true }
const quantity = { chave: 'quantidade', tipo: 'inteiro', unidade: 'unidades', min: 1, max: 10000, obrigatorio: false }
const gym = { campos: [
  { chave: 'series', tipo: 'inteiro', unidade: 'series', min: 1, max: 100, obrigatorio: true },
  { chave: 'repeticoes', tipo: 'inteiro', unidade: 'repeticoes', min: 1, max: 1000, obrigatorio: true },
  { chave: 'cargaKg', tipo: 'decimal', unidade: 'kg', min: 0, max: 1000, obrigatorio: false },
] }
const yoga = [
  { atividadeId: 'arvore', revisar: true, entradas: { duracaoSegundos: '40' } },
  { atividadeId: 'saudacao', revisar: true },
]
const definitions = { arvore: { campos: [duration] }, saudacao: { campos: [duration, quantity] } }

function plan(activities, definitions, inputs, scope = 'pending', selected = []) {
  return planBulkPrescriptions(activities, definitions, bulkFields(activities, definitions), inputs, scope, new Set(selected))
}

test('aplica a métrica comum mesmo quando as atividades têm conjuntos distintos', () => {
  const result = plan(yoga, definitions, { duracaoSegundos: '25', quantidade: '2' }, 'all')
  assert.deepEqual(result.metrics.map(({ chave, targets }) => [chave, targets]), [
    ['duracaoSegundos', ['arvore', 'saudacao']], ['quantidade', ['saudacao']],
  ])
  assert.equal(result.replaced, 1)
  assert.equal(result.incompatible, 0)
})

test('preserva metas individuais e limita o escopo aos exercícios selecionados', () => {
  const inputs = { duracaoSegundos: '25' }
  const pending = plan(yoga, definitions, inputs)
  assert.deepEqual(pending.updates.map(({ id }) => id), ['saudacao'])
  assert.equal(pending.replaced, 0)
  const selected = plan(yoga, definitions, inputs, 'selected', ['arvore'])
  assert.deepEqual(selected.updates.map(({ id }) => id), ['arvore'])
  assert.equal(selected.replaced, 1)
})

test('rejeita valores fora do limite e deixa a carga fora da prescrição rápida', () => {
  const activity = { atividadeId: 'supino', revisar: true, entradas: { cargaKg: '20,5' } }
  const fields = { supino: gym }
  const invalid = plan([activity], fields, { series: '101', cargaKg: '35' })
  assert.ok(invalid.metrics[0].error)
  assert.deepEqual(invalid.updates, [])
  const valid = plan([activity], fields, { series: '3', repeticoes: '12', cargaKg: '35' })
  assert.deepEqual(valid.updates[0].entries, { series: '3', repeticoes: '12', cargaKg: '20,5' })
})

test('valida limites por atividade sem reprovar valores aceitos por outra definição', () => {
  const withDifferentLimit = { ...definitions, arvore: { campos: [{ ...duration, max: 30 }] } }
  const result = plan(yoga, withDifferentLimit, { duracaoSegundos: '40' }, 'all')
  assert.deepEqual(result.metrics[0].targets, ['saudacao'])
  assert.equal(result.incompatible, 1)
})

test('sugestões preenchem apenas lacunas e a revisão exige todos os campos obrigatórios', () => {
  const activity = { atividadeId: 'supino', revisar: true, entradas: { cargaKg: '20', series: '2' } }
  const definition = { ...gym, sugestao: { series: '3', repeticoes: '12', cargaKg: '25' } }
  assert.equal(reviewPrescription(activity, definition).state, 'pending')
  const entradas = suggestionInputs(activity, definition)
  assert.deepEqual(entradas, { series: '2', repeticoes: '12', cargaKg: '20' })
  assert.equal(reviewPrescription({ ...activity, entradas }, definition).state, 'defined')
  assert.equal(reviewPrescription({ ...activity, entradas: { ...entradas, repeticoes: '0' } }, definition).state, 'invalid')
})

test('desfaz o lote, mantém edições posteriores e restaura ausência de uma entrada explícita', () => {
  const activity = { atividadeId: 'supino', valores: { series: 2, repeticoes: 10 } }
  const entradas = { series: '3', repeticoes: '12' }
  const previous = prescriptionUndo(activity, entradas)
  assert.deepEqual(restorePrescriptionInputs({ ...activity, entradas }, previous), activity)
  const edited = { ...activity, entradas: { ...entradas, repeticoes: '15', cargaKg: '20' } }
  assert.deepEqual(restorePrescriptionInputs(edited, previous).entradas, { series: '2', repeticoes: '15', cargaKg: '20' })
})
