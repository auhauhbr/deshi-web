import { api } from './api.js'
import { getOperationErrorMessage } from './authService.js'

const base = '/modelos-treino'
const ownPath = (id) => base + '/' + encodeURIComponent(id)
const officialPath = (id) => base + '/oficiais/' + encodeURIComponent(id)

async function request(method, path, { signal, data, failureMessage = 'Não foi possível concluir a operação com o modelo. Tente novamente.' } = {}) {
  try {
    const response = await api.request({ method, url: path, signal, data, skipGlobalLoading: true })
    return response.data
  } catch (error) {
    const failure = new Error(getOperationErrorMessage(error, failureMessage))
    failure.status = error.response?.status
    throw failure
  }
}

export const listarModelos = (_id, signal) => request('get', base, {
  signal, failureMessage: 'Não foi possível carregar seus modelos de treino. Tente novamente.',
})
export const listarModelosOficiais = (_id, signal) => request('get', base + '/oficiais', {
  signal, failureMessage: 'Não foi possível carregar os modelos DESHI. Tente novamente.',
})
export const buscarModelo = (id, signal) => request('get', ownPath(id), { signal })
export const buscarModeloOficial = (id, signal) => request('get', officialPath(id), { signal })
export const criarModelo = (data) => request('post', base, { data })
export const atualizarModelo = (id, data) => request('put', ownPath(id), { data })
export const arquivarModelo = (id, atualizadoEm) => request('post', ownPath(id) + '/arquivar', { data: { atualizadoEm } })
