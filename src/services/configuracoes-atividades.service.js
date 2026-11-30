import { api } from './api.js'
import { getApiErrorMessage } from './authService.js'
import { METRICAS_ATIVIDADE, metricaPermitida, validarValoresAtividade } from '../utils/metricas-atividade.js'

const camposPath = (id) => `/atividades/${encodeURIComponent(id)}/campos-configuracao`

function apiFailure(error, fallback) {
  const failure = new Error(getApiErrorMessage(error, fallback))
  failure.status = error.response?.status
  throw failure
}

function validarCampos(campos) {
  if (!Array.isArray(campos) || !campos.length || new Set(campos.map((campo) => campo?.chave)).size !== campos.length || campos.some((campo) => {
    if (!campo || !metricaPermitida(campo.chave)) return true
    const metrica = METRICAS_ATIVIDADE[campo.chave]
    return campo.tipo !== metrica.tipo || campo.unidade !== metrica.unidade || typeof campo.obrigatorio !== 'boolean' ||
      (campo.min !== undefined && !Number.isFinite(campo.min)) ||
      (campo.max !== undefined && !Number.isFinite(campo.max)) ||
      (campo.min !== undefined && campo.max !== undefined && campo.min > campo.max)
  })) {
    throw new Error('Não foi possível ler as informações de configuração desta atividade. Tente novamente.')
  }
  return campos.map(({ chave, tipo, obrigatorio, unidade, min, max }) => ({ chave, tipo, obrigatorio, unidade, ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) }))
}

async function consultarDefinicao(atividadeId, signal, incluirPadrao) {
  let data
  try {
    const response = await api.get(camposPath(atividadeId), {
      signal, skipGlobalLoading: incluirPadrao,
      ...(incluirPadrao && { params: { incluirPadrao: '1' } }),
    })
    data = response.data
  } catch (error) {
    apiFailure(error, 'Não foi possível carregar a configuração da atividade.')
  }
  if (data?.atividadeId !== atividadeId) throw new Error('Não foi possível ler as informações desta atividade. Tente novamente.')
  return { campos: validarCampos(data.campos), configuracaoPadrao: data.configuracaoPadrao, midiaUrl: data.midiaUrl }
}

export async function buscarCamposAtividade(atividadeId, signal) {
  return (await consultarDefinicao(atividadeId, signal, false)).campos
}

export async function buscarPrescricaoAtividade(atividadeId, signal) {
  const { campos, configuracaoPadrao, midiaUrl } = await consultarDefinicao(atividadeId, signal, true)
  const valores = configuracaoPadrao?.valores
  let sugestao = null
  if (valores && Object.entries(valores).every(([key, value]) => Number.isFinite(value) && campos.some((campo) => campo.chave === key))) {
    const entradas = Object.fromEntries(Object.entries(valores).map(([key, value]) => [key, String(value)]))
    if (!Object.keys(validarValoresAtividade(campos, entradas).errors).length) sugestao = entradas
  }
  return { campos, sugestao, midiaUrl: typeof midiaUrl === 'string' ? midiaUrl : undefined, temSuporteAPadrao: configuracaoPadrao !== undefined }
}

export function definirCamposAtividade(atividadeId, campos, signal) {
  return api.post(camposPath(atividadeId), { campos: validarCampos(campos) }, { signal })
    .then(({ data }) => data)
    .catch((error) => apiFailure(error, 'Não foi possível salvar os campos da atividade.'))
}

export function criarConfiguracaoAtividade(atividadeId, valores, signal) {
  if (!valores || typeof valores !== 'object' || Array.isArray(valores) || Object.entries(valores).some(([chave, value]) => !metricaPermitida(chave) || !Number.isFinite(value))) {
    throw new Error('Confira os valores informados antes de salvar.')
  }
  return api.post(`/atividades/${encodeURIComponent(atividadeId)}/configuracoes`, { valores }, { signal })
    .then(({ data }) => data)
    .catch((error) => apiFailure(error, 'Não foi possível salvar a configuração da atividade.'))
}

export function buscarConfiguracao(id, signal) {
  return api.get(`/configuracoes-atividades/${encodeURIComponent(id)}`, { signal })
    .then(({ data }) => data)
    .catch((error) => apiFailure(error, 'Não foi possível carregar a configuração da atividade.'))
}
