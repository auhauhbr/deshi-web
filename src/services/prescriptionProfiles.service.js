import { api } from './api.js'
import { getOperationErrorMessage } from './authService.js'

const base = '/perfis-prescricao'
const path = (id) => base + '/' + encodeURIComponent(id)

async function request(method, url, config, failureMessage = 'Não foi possível concluir a operação com o perfil de prescrição. Tente novamente.') {
  try {
    return (await api.request({ method, url, skipGlobalLoading: true, ...config })).data
  } catch (error) {
    throw new Error(getOperationErrorMessage(error, failureMessage))
  }
}

export const listProfiles = (modalidadeId, signal) => request('get', base, { params: { modalidadeId }, signal },
  'Não foi possível carregar seus perfis de prescrição. Tente novamente.')
export const saveProfile = (data, id) => request(id ? 'put' : 'post', id ? path(id) : base, { data })
export const deleteProfile = (id, atualizadoEm) => request('delete', path(id), { params: { atualizadoEm } })
