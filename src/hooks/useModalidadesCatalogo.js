import { useEffect, useState } from 'react'
import { getMinhasModalidades, getModalidades } from '../services/modalidades.service.js'
import { getApiErrorMessage } from '../services/authService.js'

function useModalidadesRequest(load, enabled, skipGlobalLoading) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const loading = enabled && result?.attempt !== attempt

  useEffect(() => {
    if (!enabled) return undefined
    const controller = new AbortController()
    load(controller.signal, { skipGlobalLoading }).then((data) => {
      if (!controller.signal.aborted) setResult({ attempt, data, error: '' })
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setResult({ attempt, error: error.response || error.request ? getApiErrorMessage(error, 'Não foi possível carregar as modalidades.') : error.message })
      }
    })
    return () => controller.abort()
  }, [attempt, enabled, load, skipGlobalLoading])

  return {
    modalidades: result?.data ?? [],
    loading,
    error: loading ? '' : result?.error ?? '',
    retry: () => setAttempt((value) => value + 1),
    replace: (data) => setResult({ attempt, data, error: '' }),
  }
}

export function useModalidadesCatalogo({ skipGlobalLoading = true, includeGlobal = 'never' } = {}) {
  const mine = useModalidadesRequest(getMinhasModalidades, true, skipGlobalLoading)
  const needsGlobal = includeGlobal === 'always' ||
    (includeGlobal === 'when-empty' && !mine.loading && !mine.error && mine.modalidades.length === 0)
  const global = useModalidadesRequest(getModalidades, needsGlobal, skipGlobalLoading)
  return { ...mine, global }
}
