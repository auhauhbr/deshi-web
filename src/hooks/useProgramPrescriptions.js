import { useEffect, useRef, useState } from 'react'
import { buscarPrescricaoAtividade } from '../services/configuracoes-atividades.service.js'

export function useProgramPrescriptions(activities) {
  const cache = useRef(new Map())
  const [results, setResults] = useState({})
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify([...new Set((activities || []).map((activity) => activity.atividadeId))].sort())

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const ids = JSON.parse(key).filter((id) => !cache.current.has(id))

    async function loadNext() {
      while (ids.length && !signal.aborted) {
        const id = ids.shift()
        let result
        try {
          result = await buscarPrescricaoAtividade(id, signal)
        } catch (error) {
          result = { error: error.message, missingDefinition: error.status === 409, status: error.status }
        }
        if (signal.aborted) return
        cache.current.set(id, result)
        setResults((current) => ({ ...current, [id]: result }))
      }
    }

    const workers = Math.min(ids.length, 4)
    for (let worker = 0; worker < workers; worker++) void loadNext()
    return () => controller.abort()
  }, [key, attempt])

  function retry(id) {
    cache.current.delete(id)
    setResults((current) => ({ ...current, [id]: undefined }))
    setAttempt((current) => current + 1)
  }

  return { results, retry }
}
