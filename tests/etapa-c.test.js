import assert from 'node:assert/strict'
import test from 'node:test'
import { clock, editableExecutionFields, measuredWindow, preparedExecution } from '../src/pages/Sessions/sessionExecution.js'

test('prescrição inicia a atividade e a unidade seguinte preserva zero e ausência confirmados', () => {
  const fields = editableExecutionFields(['series', 'repeticoes', 'cargaKg', 'descansoSegundos', 'duracaoSegundos'].map(chave => ({
    chave, obrigatorio: chave === 'duracaoSegundos',
  })))
  const activity = { prescribed: { series: 3, repeticoes: 12, cargaKg: 20, descansoSegundos: 90, duracaoSegundos: 30 } }
  assert.deepEqual(preparedExecution(activity, fields), { repeticoes: '12', cargaKg: '20' })
  assert.deepEqual(preparedExecution(activity, fields, { values: { repeticoes: 9 } }), { repeticoes: '9' })
  assert.deepEqual(preparedExecution(activity, fields, { values: { repeticoes: 9, cargaKg: 0 } }), { repeticoes: '9', cargaKg: '0' })
})

test('o cronômetro usa timestamps e preserva o descanso após uma pausa', () => {
  const intervals = [
    { startedAt: '2026-01-01T13:00:00Z', endedAt: '2026-01-01T13:01:10Z' },
    { startedAt: '2026-01-01T13:02:10Z' },
  ]
  const from = '2026-01-01T13:00:00Z'
  assert.equal(measuredWindow(intervals, from, Date.parse('2026-01-01T13:02:30Z'), false), 70000)
  assert.equal(measuredWindow(intervals, from, Date.parse('2026-01-01T13:02:30Z'), true), 90000)
  assert.equal(measuredWindow(intervals, from, Date.parse('2026-01-01T13:02:50Z'), true), 110000)
  assert.equal(clock(90000), '01:30')
  assert.equal(clock(90000000), '25:00:00')
})
