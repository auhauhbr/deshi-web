import { useCallback, useEffect, useRef, useState } from 'react'
import { getSessionState } from '../../services/sessionService.js'
import { getApiErrorMessage } from '../../services/authService.js'

export function useActivitySession(sessionId, cached, preview) {
  const [session, setSession] = useState(cached)
  const [busy, setBusy] = useState(false)
  const [verified, setVerified] = useState(preview)
  const [message, setMessage] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const pending = useRef(false)
  const query = useRef(null)
  const controller = useRef(null)

  const refresh = useCallback(async (afterWrite = false) => {
    if (preview || pending.current && !afterWrite) return false
    if (query.current) return query.current
    const signal = controller.current?.signal
    if (!signal || signal.aborted) return false
    setVerified(false)
    const request = getSessionState(sessionId, signal).then(result => {
      if (signal.aborted) return false
      setSession(result)
      setNow(Date.now())
      setVerified(true)
      return true
    }, error => {
      if (!signal.aborted) setMessage(getApiErrorMessage(error, 'Conecte-se para conferir o estado da sessão.'))
      return false
    }).finally(() => { if (query.current === request) query.current = null })
    query.current = request
    return request
  }, [preview, sessionId])

  useEffect(() => {
    if (preview) return undefined
    const sync = new AbortController()
    controller.current = sync
    function returnToPage() {
      if (!document.hidden) void refresh()
    }
    void refresh()
    window.addEventListener('focus', returnToPage)
    window.addEventListener('online', returnToPage)
    window.addEventListener('pageshow', returnToPage)
    document.addEventListener('visibilitychange', returnToPage)
    return () => {
      sync.abort()
      controller.current = null
      query.current = null
      window.removeEventListener('focus', returnToPage)
      window.removeEventListener('online', returnToPage)
      window.removeEventListener('pageshow', returnToPage)
      document.removeEventListener('visibilitychange', returnToPage)
    }
  }, [preview, refresh])

  const live = !preview && ['IN_PROGRESS', 'PAUSED'].includes(session?.status)
  useEffect(() => {
    if (!live) return undefined
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [live])

  async function change(operation) {
    if (!verified || pending.current || query.current) return false
    pending.current = true
    const signal = controller.current?.signal
    setBusy(true)
    setMessage('')
    try {
      const next = await operation()
      if (signal?.aborted) return false
      setSession(next)
      setNow(Date.now())
      return true
    } catch (error) {
      if (signal?.aborted) return false
      const status = error.response?.status
      if (!status || status >= 500 || status === 409) {
        // Uma resposta perdida pode ter confirmado a escrita. Só libere outra ação após nova leitura.
        if (await refresh(true)) setMessage('Estado conferido no servidor. Revise a unidade atual antes de continuar.')
      } else setMessage(getApiErrorMessage(error, 'Não foi possível atualizar esta atividade.'))
      return false
    } finally {
      pending.current = false
      if (!signal?.aborted) setBusy(false)
    }
  }

  return { session, busy, verified, now, message, setMessage, refresh, change }
}
