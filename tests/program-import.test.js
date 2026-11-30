import assert from 'node:assert/strict'
import test from 'node:test'
import { applyProgramImport, inspectImportActivities, prepareProgramImport, projectProgramSource } from '../src/pages/TrainingProgram/programImport.js'
import { planBulkPrescriptions, bulkFields, reviewPrescription, suggestionInputs } from '../src/pages/TrainingProgram/programPrescription.js'
import { programDraftKey, readProgramDraft, writeProgramDraft } from '../src/services/programDraft.js'

const field = (chave, tipo, unidade, min, max, obrigatorio = false) => ({ chave, tipo, unidade, min, max, obrigatorio })
const fields = [
  field('series', 'inteiro', 'series', 1, 100, true),
  field('repeticoes', 'inteiro', 'repeticoes', 1, 20, true),
  field('descansoSegundos', 'duracao', 's', 0, 120),
  field('cargaKg', 'decimal', 'kg', 0, 100),
]
const catalogItem = (id, modalidadeId = 'gym', origem = 'PADRAO') => ({
  id, modalidadeId, nome: 'Atividade ' + id, origem, midiaUrl: 'https://exemplo.test/demo.mp4',
})
const item = (atividadeId, ordem, valores) => ({ atividadeId, ordem, ...(valores !== undefined && { valores }) })
const source = (atividades) => projectProgramSource({
  id: 'original', alunoId: 'aluno-original', version: 9, sessoes: [{ id: 'segredo' }],
  nome: 'Original', modalidadeId: 'gym', iconeUrl: 'https://exemplo.test/icone.png', atividades,
})
const draft = ({ atividades = [], modalidadeId = '', nome = '' } = {}) => ({ alunoId: 'destino', atividades, modalidadeId, nome, iconeUrl: '' })
const prepare = (source, catalog, definitions, reuse = true) =>
  prepareProgramImport(source, inspectImportActivities(source, catalog, definitions), definitions, reuse)

test('projeta somente os campos permitidos e mantém uma atividade com cargas pendentes e zero válido', () => {
  const original = source([item('a', 1, { series: 2, repeticoes: 8, descansoSegundos: 0, cargaKg: 0 })])
  assert.deepEqual(Object.keys(original), ['nome', 'modalidadeId', 'iconeUrl', 'atividades'])
  const plan = prepare(original, [catalogItem('a')], { a: { campos: fields } })
  assert.equal(plan.pending, 1)
  assert.deepEqual(plan.activities[0].entradas, { series: '2', repeticoes: '8', descansoSegundos: '0' })
  assert.deepEqual(plan.activities[0].revisoesImportacao, [{ chave: 'cargaKg', valor: 0, motivo: 'carga' }])
  assert.equal(reviewPrescription(plan.activities[0], { campos: fields }).blocking, true)
  const copy = applyProgramImport(draft(), plan, { nome: 'Cópia', mode: 'merge' })
  assert.equal(copy.alunoId, 'destino')
  assert.equal(copy.iconeUrl, original.iconeUrl)
  assert.equal(copy.nome, 'Cópia')
  assert.deepEqual(Object.keys(copy).sort(), ['alunoId', 'atividades', 'iconeUrl', 'modalidadeId', 'nome'])
})

test('mantém a ordem de 15 atividades padrão e personalizadas e importa somente a estrutura', () => {
  const reversed = Array.from({ length: 15 }, (_, index) => item(String(index), index + 1, { series: 1 })).reverse()
  const entries = reversed.map(({ atividadeId }) => catalogItem(atividadeId, 'gym', Number(atividadeId) % 2 ? 'PADRAO' : 'PERSONALIZADA'))
  const definitions = Object.fromEntries(entries.map(({ id }) => [id, { campos: fields }]))
  const plan = prepare(source(reversed), entries, definitions, false)
  assert.deepEqual(plan.activities.map((activity) => activity.ordem), Array.from({ length: 15 }, (_, index) => index + 1))
  assert.ok(plan.activities.every(({ entradas, revisoesImportacao }) => !Object.keys(entradas).length && revisoesImportacao === undefined))
  assert.equal(plan.pending, 15)
})

test('mantém divergências de chave, tipo, limites e definição ausente para revisão', () => {
  const plan = prepare(source([
    item('a', 1, { series: 1.2, antiga: 99, repeticoes: 21 }),
    item('b', 2, { descansoSegundos: 0 }),
    item('c', 3, {}),
  ]), ['a', 'b', 'c'].map((id) => catalogItem(id)), {
    a: { campos: fields }, b: { missingDefinition: true }, c: { campos: [{ ...fields[2], unidade: 'kg' }] },
  })
  assert.deepEqual(plan.activities[0].revisoesImportacao.map(({ motivo }) => motivo), ['invalido', 'removido', 'invalido'])
  assert.deepEqual(plan.activities[1].revisoesImportacao, [{ chave: 'descansoSegundos', valor: 0, motivo: 'sem-definicao' }])
  assert.equal(plan.pending, 2)
})

test('identifica duplicatas, modalidade diferente e indisponíveis sem revelar metadados', () => {
  const program = source([item('a', 1), item('a', 2), item('b', 3), item('c', 4), item('d', 5)])
  const definitions = { d: { status: 404 } }
  const inspected = inspectImportActivities(program, [catalogItem('a'), catalogItem('b', 'yoga'), catalogItem('d')], definitions)
  assert.equal(inspected[4].activity, undefined)
  const plan = prepareProgramImport(program, inspected, definitions, true)
  assert.deepEqual(plan.activities.map(({ atividadeId }) => atividadeId), ['a'])
  assert.deepEqual(plan.excluded.map(({ motivo }) => motivo), [
    'Atividade duplicada na origem.', 'Atividade de outra modalidade.', 'Atividade indisponível.', 'Atividade indisponível.',
  ])
})

test('mescla lacunas autorizadas, preserva nome, ordem, remoções e valores e bloqueia outra modalidade', () => {
  const past = draft({ nome: 'Digitado', modalidadeId: 'gym', atividades: [
    { atividadeId: 'local', ordem: 1, entradas: { series: '7' } },
    { atividadeId: 'a', ordem: 2, entradas: { series: '9', descansoSegundos: '' }, metasRemovidas: ['descansoSegundos'] },
  ] })
  const plan = prepare(source([
    item('a', 1, { series: 3, repeticoes: 6, descansoSegundos: 20, cargaKg: 10 }), item('b', 2),
  ]), [catalogItem('a'), catalogItem('b')], { a: { campos: fields }, b: { campos: fields } })
  const copy = applyProgramImport(past, plan, { nome: 'Cópia', mode: 'merge', fillGaps: true })
  assert.equal(copy.nome, 'Digitado')
  assert.deepEqual(copy.atividades.map(({ atividadeId }) => atividadeId), ['local', 'a', 'b'])
  assert.deepEqual(copy.atividades[1].entradas, { series: '9', repeticoes: '6', descansoSegundos: '' })
  assert.equal(copy.atividades[1].revisoesImportacao[0].motivo, 'carga')
  assert.equal(applyProgramImport(past, { ...plan, modalidadeId: 'yoga' }, { nome: 'Outro', mode: 'merge' }), null)
  assert.equal(applyProgramImport(past, plan, { nome: 'Outro', mode: 'replace' }).nome, 'Outro')
})

test('distingue legado de vazio explícito e exige definição para todo item importado', () => {
  const definition = { campos: [fields[2]], sugestao: { descansoSegundos: '0' } }
  const plan = prepare(source([item('a', 1), item('b', 2, {})]), [catalogItem('a'), catalogItem('b')], { a: definition, b: definition })
  const [legacy, explicit] = plan.activities
  assert.equal(legacy.semMetasNaOrigem, true)
  assert.equal(explicit.semMetasNaOrigem, undefined)
  assert.equal(reviewPrescription(legacy, undefined).blocking, true)
  assert.deepEqual(reviewPrescription(legacy, definition).valores, {})
  assert.deepEqual(reviewPrescription(explicit, definition).valores, {})
  assert.deepEqual(suggestionInputs(legacy, definition), { descansoSegundos: '0' })
})

test('persiste revisões no escopo certo e impede que sugestões ou lote de pendentes restaurem remoções', () => {
  const storage = new Map()
  globalThis.sessionStorage = { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) }
  try {
    const key = programDraftKey('pro', 'destino')
    const definition = { campos: fields, sugestao: { series: '1', repeticoes: '8', cargaKg: '11', descansoSegundos: '10' } }
    const saved = draft({ atividades: [{
      atividadeId: 'a', importada: true, revisar: true, entradas: { descansoSegundos: '' }, metasRemovidas: ['descansoSegundos'],
      revisoesImportacao: [{ chave: 'cargaKg', valor: 0, motivo: 'carga' }],
    }] })
    writeProgramDraft(key, { ...saved, salvamentoIncerto: 'Treino' })
    assert.equal(readProgramDraft(programDraftKey('outro', 'destino')), null)
    assert.equal(readProgramDraft(programDraftKey('pro', 'original')), null)
    const restored = readProgramDraft(key)
    assert.equal(restored.salvamentoIncerto, 'Treino')
    const [activity] = restored.atividades
    assert.equal(activity.revisoesImportacao[0].valor, 0)
    assert.deepEqual(suggestionInputs(activity, definition, { collective: true }), { series: '1', repeticoes: '8', descansoSegundos: '' })
    const definitions = { a: definition }
    const plan = planBulkPrescriptions([activity], definitions, bulkFields([activity], definitions), { series: '2', descansoSegundos: '10' }, 'pending', new Set())
    assert.deepEqual(plan.updates[0].entries, { series: '2', descansoSegundos: '' })
  } finally {
    delete globalThis.sessionStorage
  }
})

test('uma métrica retirada após a prévia ainda bloqueia o salvamento', () => {
  const activity = { atividadeId: 'a', importada: true, revisar: true, entradas: { descansoSegundos: '0' } }
  assert.equal(reviewPrescription(activity, { campos: [fields[3]] }).blocking, true)
  assert.deepEqual(reviewPrescription({ ...activity, entradas: {} }, { campos: [fields[3]] }).valores, {})
})
