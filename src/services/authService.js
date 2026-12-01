import { api, TOKEN_STORAGE_KEY } from './api.js'

const USER_STORAGE_KEY = 'deshi.user'

export async function registerUser({ email, name, password, profile, birthDate, gender }) {
  const { data } = await api.post('/users', { email, name, password, profile, birthDate, gender })
  return data
}

export async function loginUser({ email, password }) {
  const { data } = await api.post('/login', { email, password })
  localStorage.setItem(TOKEN_STORAGE_KEY, data.token)
  localStorage.setItem('deshi.user', JSON.stringify(data.user))
  return data.user
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_STORAGE_KEY) || 'null')
  } catch {
    return null
  }
}

export function updateStoredUser(fields) {
  const storedUser = getStoredUser() || {}
  const updatedUser = { ...storedUser, ...fields }
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser))
  return updatedUser
}

export async function logoutUser() {
  try {
    await api.post('/logout')
  } finally {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem('deshi.user')
  }
}

export function getApiErrorMessage(error, fallbackMessage) {
  if (error.code === 'ECONNABORTED') return 'A conexão demorou demais. Tente novamente.'
  if (!error.response) return 'Não foi possível conectar ao servidor. Verifique se a API está em execução.'
  return typeof error.response.data === 'string'
    ? error.response.data
    : error.response.data?.message || error.response.data?.mensagem || fallbackMessage
}

export function getOperationErrorMessage(error, fallbackMessage) {
  const status = error.response?.status
  // Older API deployments can include database diagnostics in 5xx responses.
  return status >= 400 && status < 500 ? getApiErrorMessage(error, fallbackMessage) : fallbackMessage
}
