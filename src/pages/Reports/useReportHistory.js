import { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { getApiErrorMessage } from '../../services/authService.js'

export function useReportHistory(studentId, filters, enabled = true) {
  const key = JSON.stringify([studentId ?? '', filters])
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState(null)

  useEffect(() => {
    if (!enabled) return undefined
    const controller = new AbortController()
    const [owner, params] = JSON.parse(key)
    const path = owner ? '/students/' + encodeURIComponent(owner) + '/sessions/history' : '/sessions/history'
    api.get(path, { params, signal: controller.signal, skipGlobalLoading: true }).then(({ data }) => {
      if (!controller.signal.aborted) setState({ key, attempt, data: Array.isArray(data) ? data : [] })
    }, error => {
      if (!controller.signal.aborted) setState({ key, attempt, error: getApiErrorMessage(error, 'Não foi possível consultar o histórico.') })
    })
    return () => controller.abort()
  }, [key, enabled, attempt])

  const current = state?.key === key && state.attempt === attempt ? state : null
  return { rows: current?.data ?? [], error: current?.error, loading: enabled && !current, retry: () => setAttempt(value => value + 1) }
}
