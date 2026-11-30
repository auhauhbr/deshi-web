import { metricaPermitida } from '../utils/metricas-atividade.js'

const fallbackDrafts = new Map()

export function programDraftKey(professionalId, studentId, programId) {
  if (!professionalId || !studentId) return null
  return ['deshi.program-draft.v1', professionalId, studentId, programId || 'novo'].map(encodeURIComponent).join(':')
}

export function templateDraftKey(professionalId, templateId) {
  if (!professionalId) return null
  return ['deshi.template-draft.v1', professionalId, templateId || 'novo'].map(encodeURIComponent).join(':')
}

function safeMediaUrl(value) {
  if (!value) return ''
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash ? value : ''
  } catch {
    return ''
  }
}

export function readProgramDraft(key) {
  if (!key) return null
  if (fallbackDrafts.has(key)) return fallbackDrafts.get(key)
  try {
    const draft = JSON.parse(sessionStorage.getItem(key))
    return draft && typeof draft.nome === 'string' && typeof draft.modalidadeId === 'string' && Array.isArray(draft.atividades) ? draft : null
  } catch {
    return null
  }
}

function snapshotEntries(entries = {}) {
  return Object.fromEntries(Object.entries(entries).filter(([chave, value]) => metricaPermitida(chave) && typeof value === 'string'))
}

function snapshotActivity({ atividadeId, ordem, nome, modalidadeId, valores, entradas, midiaUrl, revisar, importada, semMetasNaOrigem, metasRemovidas, revisoesImportacao }) {
  const media = safeMediaUrl(midiaUrl)
  return {
    atividadeId, ordem, nome, modalidadeId,
    ...(media && { midiaUrl: media }),
    ...(valores && { valores: Object.fromEntries(Object.entries(valores).filter(([, value]) => Number.isFinite(value))) }),
    ...(entradas && { entradas: snapshotEntries(entradas) }),
    ...(revisar && { revisar: true }),
    ...(importada && { importada: true }),
    ...(semMetasNaOrigem && { semMetasNaOrigem: true }),
    ...(metasRemovidas?.length && { metasRemovidas: metasRemovidas.filter(metricaPermitida) }),
    ...(revisoesImportacao?.length && { revisoesImportacao: revisoesImportacao.map(({ chave, valor, motivo }) => ({
      chave: String(chave).slice(0, 80), motivo, ...(Number.isFinite(valor) && { valor }),
    })) }),
  }
}

export function writeProgramDraft(key, draft) {
  if (!key) return false
  const snapshot = {
    nome: draft.nome,
    iconeUrl: safeMediaUrl(draft.iconeUrl),
    alunoId: draft.alunoId,
    modalidadeId: draft.modalidadeId,
    atividades: draft.atividades.map(snapshotActivity),
    ...(typeof draft.descricao === 'string' && { descricao: draft.descricao }),
    ...(typeof draft.atualizadoEm === 'string' && { atualizadoEm: draft.atualizadoEm }),
    ...(typeof draft.salvamentoIncerto === 'string' && { salvamentoIncerto: draft.salvamentoIncerto }),
    ...(draft.prescricaoRapida && { prescricaoRapida: {
      entradas: snapshotEntries(draft.prescricaoRapida.entradas ?? {}),
      escopo: draft.prescricaoRapida.escopo,
      selecionadas: draft.prescricaoRapida.selecionadas,
    } }),
    ...(draft.desfazerMetas && { desfazerMetas: draft.desfazerMetas.map(({ atividadeId, entradas, aplicados }) => ({
      atividadeId, aplicados: snapshotEntries(aplicados), ...(entradas !== undefined && { entradas: snapshotEntries(entradas) }),
    })) }),
    ...(draft.selecao && { selecao: {
      modalidadeId: draft.selecao.modalidadeId,
      filtros: draft.selecao.filtros,
      rolagem: draft.selecao.rolagem,
      selecionadas: draft.selecao.selecionadas.map(snapshotActivity),
    } }),
  }
  try {
    sessionStorage.setItem(key, JSON.stringify(snapshot))
    fallbackDrafts.delete(key)
    return snapshot.iconeUrl === draft.iconeUrl
  } catch {
    fallbackDrafts.set(key, snapshot)
    return false
  }
}

export function clearProgramDraft(key) {
  if (!key) return
  fallbackDrafts.delete(key)
  try {
    sessionStorage.removeItem(key)
  } catch {
    // O storage pode estar desativado no navegador.
  }
}

export function getProgramSelectionContext(state, professionalId) {
  const { returnTo, ownerId, studentId } = state ?? {}
  if (!professionalId || ownerId !== professionalId || typeof returnTo !== 'string') return null
  const match = /^\/alunos\/([^/]+)\/programas\/(?:novo|([^/]+)\/editar)$/.exec(returnTo)
  const template = !match && /^\/modelos\/(?:novo|([^/]+)\/editar)$/.exec(returnTo)
  if ((!match && !template) || (match && match[1] !== studentId)) return null
  const draftKey = template ? templateDraftKey(professionalId, template[1]) : programDraftKey(professionalId, match[1], match[2])
  const draft = readProgramDraft(draftKey)
  if (!draft?.modalidadeId || !Array.isArray(draft.atividades)) return null
  return { ...state, programDraft: draft, draftKey, isTemplate: Boolean(template) }
}
