import test from 'node:test'
import assert from 'node:assert/strict'
import { sessionActivityMedia, catalogMediaCredits } from '../src/utils/catalogMedia.js'
import entries from '../src/utils/catalogMedia.json' with { type: 'json' }

test('o fallback histórico exige identidade e nunca troca um snapshot preenchido', () => {
  const { id, name, url } = entries.find(item => item.name === 'Supino reto')
  const historical = { activityId: id, nome: name }
  assert.equal(sessionActivityMedia(historical), url)
  assert.equal(sessionActivityMedia({ ...historical, midiaUrl: 'https://example.test/snapshot.mp4' }), 'https://example.test/snapshot.mp4')
  assert.equal(sessionActivityMedia({ ...historical, nome: 'Supino reto na máquina' }), undefined)
  assert.equal(sessionActivityMedia({ ...historical, activityId: 'outro-id' }), undefined)
})

test('os créditos são associados somente à mídia curada da atividade padrão', () => {
  const { id, name, url } = entries.find(item => item.name === 'Nado crawl')
  const activity = { id, nome: name, origem: 'PADRAO', midiaUrl: 'https://deshi.test' + url }
  assert.equal(catalogMediaCredits(activity)?.author, 'It is a wonderful world')
  assert.equal(catalogMediaCredits({ ...activity, origem: 'PERSONALIZADA' }), undefined)
  assert.equal(catalogMediaCredits({ ...activity, midiaUrl: 'https://deshi.test/outro.webm' }), undefined)
})
