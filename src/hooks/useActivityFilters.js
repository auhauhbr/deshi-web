import { useLayoutEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'

export function useActivityFilters() {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const latestParams = useRef(params)

  useLayoutEffect(() => { latestParams.current = params }, [params])

  function update(changes) {
    const current = latestParams.current
    const next = new URLSearchParams(current)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (next.toString() !== current.toString()) {
      latestParams.current = next
      setParams(next, { replace: true, state })
    }
  }
  return {
    search: params.get('busca') ?? '',
    modalityId: params.get('modalidadeId') ?? '',
    group: params.get('grupo') ?? '',
    onlyMine: params.get('minhas') === '1',
    onlyStandard: params.get('origem') === 'padrao',
    update,
  }
}
