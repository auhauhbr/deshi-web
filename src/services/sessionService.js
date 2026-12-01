import { api } from './api.js'

export async function getStudentPrograms({ skipGlobalLoading = false } = {}) {
  const { data } = await api.get('/programas', { skipGlobalLoading })

  if (!Array.isArray(data)) {
    throw new Error('A API retornou uma lista de programas inválida.')
  }

  return data.map((program) => ({
    ...program,
    name: program.nome,
    activities: (program.atividades || []).map((activity) => ({
      ...activity,
      activityId: activity.atividadeId,
      order: activity.ordem,
      prescribed: activity.valores,
    })),
    professionalName: program.profissional?.name,
  }))
}

export async function getStudentProfessionals({ skipGlobalLoading = false } = {}) {
  const { data } = await api.get('/vinculos/profissionais', { skipGlobalLoading })

  if (!Array.isArray(data)) {
    throw new Error('A API retornou uma lista de profissionais inválida.')
  }

  return data
}

export async function startSession(programId) {
  const { data } = await api.post('/sessions', {
    programId
  })

  return data
}

export async function getStudentSessions({ skipGlobalLoading = false } = {}) {
  const { data } = await api.get('/sessions/history', { skipGlobalLoading })

  return data
}

export async function getProfessionalSession(sessionId, signal) {
  const { data } = await api.get(`/sessions/${encodeURIComponent(sessionId)}`, { signal })
  return data
}

export async function registerExecution(sessionId, execution) {
  const { data } = await api.post(`/sessions/${sessionId}/executions`, execution, { skipGlobalLoading: true })

  return data
}

async function sendActivityAction(sessionId, activityId, action) {
  const { data } = await api.post(
    `/sessions/${sessionId}/activities/${activityId}/${action}`,
    undefined,
    { skipGlobalLoading: true },
  )

  return data
}

export function startActivity(sessionId, activityId) {
  return sendActivityAction(sessionId, activityId, 'start')
}

export function pauseActivity(sessionId, activityId) {
  return sendActivityAction(sessionId, activityId, 'pause')
}

export function resumeActivity(sessionId, activityId) {
  return sendActivityAction(sessionId, activityId, 'resume')
}

export function startActivityRest(sessionId, activityId) {
  return sendActivityAction(sessionId, activityId, 'rest/start')
}

export function endActivityRest(sessionId, activityId) {
  return sendActivityAction(sessionId, activityId, 'rest/end')
}

export function completeActivity(sessionId, activityId) {
  return sendActivityAction(sessionId, activityId, 'complete')
}

export async function finishSession(sessionId) {
  const { data } = await api.post(`/sessions/${sessionId}/finish`)

  return data
}

export async function interruptSession(sessionId) {
  const { data } = await api.post(`/sessions/${sessionId}/interrupt`)

  return data
}

export async function pauseSession(sessionId) {
  const { data } = await api.post(`/sessions/${sessionId}/pause`)
  return data
}

export async function resumeSession(sessionId) {
  const { data } = await api.post(`/sessions/${sessionId}/resume`)
  return data
}

export async function getActivityExecutionFields(sessionId, activityId, signal) {
  const { data } = await api.get(`/sessions/${encodeURIComponent(sessionId)}/activities/${encodeURIComponent(activityId)}/fields`, {
    signal, skipGlobalLoading: true,
  })
  if (!Array.isArray(data.campos)) throw new Error('A API retornou métricas inválidas para esta atividade.')
  return data.campos
}

const activityPath = (sessionId, activityId) =>
  `/sessions/${encodeURIComponent(sessionId)}/activities/${encodeURIComponent(activityId)}`

export async function getSessionState(sessionId, signal) {
  const { data } = await api.get(`/sessions/${encodeURIComponent(sessionId)}/state`, { signal, skipGlobalLoading: true })
  return data
}

export async function recordSessionUnit(sessionId, activityId, unit) {
  const { data } = await api.post(activityPath(sessionId, activityId) + '/units', unit, { skipGlobalLoading: true })
  return data
}

export async function reviseSessionUnit(sessionId, activityId, unit) {
  const { data } = await api.patch(activityPath(sessionId, activityId) + '/units', unit, { skipGlobalLoading: true })
  return data
}

export async function addSessionObservation(sessionId, activityId, observation) {
  const { data } = await api.post(activityPath(sessionId, activityId) + '/observations', { observation }, { skipGlobalLoading: true })
  return data
}
