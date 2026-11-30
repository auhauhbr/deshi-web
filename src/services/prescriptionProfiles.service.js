import { api } from './api.js'
import { getApiErrorMessage } from './authService.js'

const base = '/perfis-prescricao'
const path = (id) => base + '/' + encodeURIComponent(id)

async function request(method, url, config) {
  try {
    return (await api.request({ method, url, skipGlobalLoading: true, ...config })).data
  } catch (error) {
    throw new Error(getApiErrorMessage(error, 'Não foi possível concluir a operação com o perfil.'))
  }
}

export const listProfiles = (modalidadeId, signal) => request('get', base, { params: { modalidadeId }, signal })
export const saveProfile = (data, id) => request(id ? 'put' : 'post', id ? path(id) : base, { data })
export const deleteProfile = (id, atualizadoEm) => request('delete', path(id), { params: { atualizadoEm } })
