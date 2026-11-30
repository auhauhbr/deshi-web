import { api } from './api.js'
import { getApiErrorMessage } from './authService.js'

function throwApiError(error, fallback) {
  const failure = new Error(getApiErrorMessage(error, fallback))
  failure.status = error.response?.status
  throw failure
}

export async function buscarPrograma(programId, signal, { skipGlobalLoading = false } = {}) {
  try {
    const { data } = await api.get(`/programas/${encodeURIComponent(programId)}`, { signal, skipGlobalLoading })
    return data
  } catch (error) {
    throwApiError(error, 'Não foi possível carregar o programa de treino.')
  }
}

export async function criarPrograma(programa, signal) {
  try {
    const { data } = await api.post('/programas', programa, { signal })
    return data
  } catch (error) {
    throwApiError(error, 'Não foi possível salvar o programa de treino.')
  }
}

export async function atualizarPrograma(programId, programa, signal) {
  try {
    const { data } = await api.put(`/programas/${encodeURIComponent(programId)}`, programa, { signal })
    return data
  } catch (error) {
    throwApiError(error, 'Não foi possível atualizar o programa de treino.')
  }
}

export async function listarProgramas(signal) {
  try {
    const { data } = await api.get('/programas', { signal, skipGlobalLoading: true })
    if (!Array.isArray(data)) throw new Error('A lista de programas não pôde ser confirmada.')
    return data
  } catch (error) {
    throwApiError(error, 'Não foi possível carregar os programas de treino.')
  }
}
