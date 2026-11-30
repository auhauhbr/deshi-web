import { METRICAS_ATIVIDADE, validarValoresAtividade } from '../../utils/metricas-atividade.js'
import { prescriptionInputs } from './programPrescription.js'

export function projectProgramSource(program) {
  return {
    nome: program.nome,
    modalidadeId: program.modalidadeId,
    iconeUrl: program.iconeUrl || '',
    atividades: (program.atividades ?? []).map(({ atividadeId, ordem, valores }) => ({
      atividadeId, ordem, ...(valores !== undefined && { valores: valores && { ...valores } }),
    })).sort((a, b) => a.ordem - b.ordem),
  }
}

export function inspectImportActivities(source, catalog, definitions = {}) {
  const seen = new Set()
  const catalogById = new Map(catalog.map((item) => [item.id, item]))
  return source.atividades.map((item) => {
    const activity = catalogById.get(item.atividadeId)
    let problem
    if (seen.has(item.atividadeId)) problem = 'Atividade duplicada na origem.'
    else if (!activity || definitions[item.atividadeId]?.status === 404) problem = 'Atividade indisponível.'
    else if (activity.modalidadeId !== source.modalidadeId) problem = 'Atividade de outra modalidade.'
    seen.add(item.atividadeId)
    return { item, activity: problem === 'Atividade indisponível.' ? undefined : activity, problem }
  })
}

export function importedValueIsValid(field, value) {
  const canonical = field && Object.hasOwn(METRICAS_ATIVIDADE, field.chave) && METRICAS_ATIVIDADE[field.chave]
  if (!canonical || canonical.tipo !== field.tipo || canonical.unidade !== field.unidade || !Number.isFinite(value)) return false
  return Object.hasOwn(validarValoresAtividade([{ ...field, min: field.min ?? canonical.min }], { [field.chave]: String(value) }).valores, field.chave)
}

export function prepareProgramImport(source, inspectedRows, definitions, reuseGoals) {
  const excluded = []
  const activities = []
  let pending = 0

  for (const { item, activity, problem } of inspectedRows) {
    if (problem) {
      excluded.push({ ordem: item.ordem, motivo: problem })
      continue
    }

    const definition = definitions[item.atividadeId]
    const fields = definition?.campos ?? []
    const entradas = {}
    const revisoesImportacao = []
    if (reuseGoals) {
      for (const [chave, valor] of Object.entries(item.valores ?? {})) {
        const field = fields.find((entry) => entry.chave === chave)
        if (!importedValueIsValid(field, valor)) {
          const motivo = !definition?.campos ? 'sem-definicao' : field ? 'invalido' : 'removido'
          revisoesImportacao.push({ chave, ...(Number.isFinite(valor) && { valor }), motivo })
        } else if (chave === 'cargaKg') {
          revisoesImportacao.push({ chave, valor, motivo: 'carga' })
        } else {
          entradas[chave] = String(valor)
        }
      }
    }

    if (!definition?.campos || revisoesImportacao.length ||
        fields.some(({ chave, obrigatorio }) => obrigatorio && !Object.hasOwn(entradas, chave))) pending++
    activities.push({
      atividadeId: activity.id,
      ordem: item.ordem,
      nome: activity.nome,
      modalidadeId: activity.modalidadeId,
      midiaUrl: activity.midiaUrl,
      entradas,
      importada: true,
      revisar: true,
      ...(reuseGoals && item.valores == null && { semMetasNaOrigem: true }),
      ...(revisoesImportacao.length && { revisoesImportacao }),
    })
  }

  return { nome: source.nome, modalidadeId: source.modalidadeId, iconeUrl: source.iconeUrl, activities, excluded, pending }
}

export function hasImportDraftContent(draft) {
  return Boolean(draft.nome.trim() || draft.modalidadeId || draft.atividades.length || draft.selecao?.selecionadas?.length)
}

export function applyProgramImport(current, source, { mode, nome, fillGaps = false, useSourceName = false }) {
  const replace = mode === 'replace'
  if (!replace && current.modalidadeId && current.modalidadeId !== source.modalidadeId) return null

  const byId = new Map(source.activities.map((activity) => [activity.atividadeId, activity]))
  const existing = replace ? [] : current.atividades.map((activity) => {
    const imported = byId.get(activity.atividadeId)
    byId.delete(activity.atividadeId)
    if (!fillGaps || !imported) return activity

    const entries = prescriptionInputs(activity)
    const conflicts = new Set(activity.revisoesImportacao?.map((review) => review.chave))
    const available = (key) => !entries[key]?.trim() && !activity.metasRemovidas?.includes(key) && !conflicts.has(key)
    const additions = Object.entries(imported.entradas).filter(([key]) => available(key))
    const reviews = (imported.revisoesImportacao ?? []).filter(({ chave }) => available(chave))
    if (!additions.length && !reviews.length) return activity
    return {
      ...activity, importada: true, revisar: true,
      entradas: { ...entries, ...Object.fromEntries(additions) },
      revisoesImportacao: [...activity.revisoesImportacao ?? [], ...reviews],
    }
  })

  const atividades = [...existing, ...byId.values()].map((activity, index) => ({ ...activity, ordem: index + 1 }))
  const addedIds = new Set(atividades.map((activity) => activity.atividadeId))
  return {
    ...current,
    nome: replace || useSourceName || !current.nome.trim() ? nome.trim() : current.nome,
    modalidadeId: source.modalidadeId,
    iconeUrl: replace || !hasImportDraftContent(current) ? source.iconeUrl : current.iconeUrl,
    atividades,
    ...(replace ? { selecao: undefined, prescricaoRapida: undefined, desfazerMetas: undefined } :
      current.selecao && { selecao: { ...current.selecao, selecionadas: current.selecao.selecionadas.filter((activity) => !addedIds.has(activity.atividadeId)) } }),
  }
}
