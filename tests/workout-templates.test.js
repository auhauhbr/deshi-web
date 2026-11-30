import assert from 'node:assert/strict'
import test from 'node:test'
import { getProgramSelectionContext, programDraftKey, readProgramDraft, templateDraftKey, writeProgramDraft } from '../src/services/programDraft.js'
import { reviewPrescription } from '../src/pages/TrainingProgram/programPrescription.js'
import { projectProgramSource } from '../src/pages/TrainingProgram/programImport.js'

test('modelos aceitam metas parciais e valores ausentes; programas continuam completos', () => {
  const definition = { campos: [
    { chave: 'series', tipo: 'inteiro', obrigatorio: true, max: 5 },
    { chave: 'repeticoes', tipo: 'inteiro', obrigatorio: true },
  ] }
  const activity = { entradas: { series: '3' } }
  assert.deepEqual(reviewPrescription(activity, definition, { partial: true }).valores, { series: 3 })
  assert.equal(reviewPrescription(activity, definition).blocking, true)
  assert.equal(reviewPrescription({ entradas: {} }, undefined, { partial: true }).blocking, undefined)
  const invalid = reviewPrescription({ entradas: { series: '6' } }, definition, { partial: true })
  assert.equal(invalid.blocking, true)
  assert.deepEqual(Object.keys(invalid.errors), ['series'])
  const outdated = reviewPrescription({ valores: { series: 3, cargaKg: 20 } }, definition, { partial: true })
  assert.equal(outdated.blocking, true)
  assert.equal(outdated.state, 'pending')
})

test('rascunho de modelo preserva revisão e descrição e fica isolado por profissional', () => {
  const cache = new Map()
  globalThis.sessionStorage = { setItem: (k, v) => cache.set(k, v), getItem: (k) => cache.get(k) }
  const state = { returnTo: '/modelos/abc/editar', ownerId: 'pro' }
  const key = templateDraftKey('pro', 'abc')
  const draft = { nome: 'Roteiro', modalidadeId: 'gym', descricao: 'Revisar', atualizadoEm: '2026-11-30T12:00:00.000Z', atividades: [] }
  assert.equal(writeProgramDraft(key, { ...draft, iconeUrl: '' }), true)
  const context = getProgramSelectionContext(state, 'pro')
  assert.equal(context.draftKey, key)
  assert.equal(context.isTemplate, true)
  assert.equal(context.programDraft.descricao, draft.descricao)
  assert.equal(context.programDraft.atualizadoEm, draft.atualizadoEm)
  assert.equal(getProgramSelectionContext(state, 'outro'), null)
  assert.equal(readProgramDraft(programDraftKey('pro', 'aluno', 'abc')), null)
})

test('a projeção de modelos mantém apenas os campos importáveis e os valores próprios', () => {
  const model = { id: 'modelo', profissionalId: 'pro', nome: 'Origem', modalidadeId: 'gym', atualizadoEm: '', atividades: [
    { atividadeId: 'a', ordem: 1, valores: { descansoSegundos: 0 }, nome: 'Atual' },
  ] }
  const source = projectProgramSource(model)
  assert.deepEqual(source, { nome: 'Origem', modalidadeId: 'gym', iconeUrl: '', atividades: [
    { atividadeId: 'a', ordem: 1, valores: { descansoSegundos: 0 } },
  ] })
  source.atividades[0].valores.descansoSegundos = 15
  assert.equal(model.atividades[0].valores.descansoSegundos, 0)
})
