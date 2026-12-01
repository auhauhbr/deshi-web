import { useCallback, useEffect, useId, useRef, useState } from 'react'

const holdMs = 600
const movementLimit = 12

export default function SessionGesture({ label, hint, holdHint, disabled, busy, onTap, onHold }) {
  const press = useRef(null)
  const [holding, setHolding] = useState(false)
  const [ready, setReady] = useState(false)
  const hintId = useId()

  const cancel = useCallback(() => {
    if (!press.current) return
    window.clearTimeout(press.current.timer)
    press.current = null
    setHolding(false)
    setReady(false)
  }, [])

  useEffect(() => {
    const cancelOtherTouch = (event) => {
      if (press.current && event.pointerId !== press.current.id) cancel()
    }
    window.addEventListener('pointerdown', cancelOtherTouch, true)
    window.addEventListener('scroll', cancel, true)
    window.addEventListener('blur', cancel)
    window.addEventListener('pagehide', cancel)
    document.addEventListener('visibilitychange', cancel)
    return () => {
      if (press.current) window.clearTimeout(press.current.timer)
      window.removeEventListener('pointerdown', cancelOtherTouch, true)
      window.removeEventListener('scroll', cancel, true)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('pagehide', cancel)
      document.removeEventListener('visibilitychange', cancel)
    }
  }, [cancel])

  function start(event) {
    if (disabled || press.current || !event.isPrimary || event.button !== 0) return
    const pressInfo = { id: event.pointerId, x: event.clientX, y: event.clientY, since: performance.now(), label, timer: null }
    press.current = pressInfo
    event.currentTarget.setPointerCapture(event.pointerId)
    if (onHold) {
      setHolding(true)
      pressInfo.timer = window.setTimeout(() => setReady(true), holdMs)
    }
  }

  function moved(event, info) {
    return Math.hypot(event.clientX - info.x, event.clientY - info.y) > movementLimit
  }

  function finish(event) {
    const info = press.current
    if (!info || event.pointerId !== info.id) return
    const held = performance.now() - info.since >= holdMs
    const outside = moved(event, info)
    cancel()
    if (disabled || outside || info.label !== label) return
    if (!held) onTap()
    else if (onHold) {
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(25)
      onHold()
    }
  }

  return <button type="button" className="activity-gesture" disabled={disabled} data-holding={holding} data-ready={ready}
    aria-label={label} aria-describedby={hintId} onPointerDown={start} onPointerUp={finish}
    onPointerMove={(event) => { if (press.current?.id === event.pointerId && moved(event, press.current)) cancel() }}
    onPointerCancel={cancel} onLostPointerCapture={cancel} onBlur={cancel}
    onContextMenu={(event) => { if (press.current) event.preventDefault() }}
    onClick={(event) => {
      // A ação de ponteiro já foi decidida no release. O click sem ponteiro mantém teclado e tecnologia assistiva.
      if (event.detail === 0 && !event.nativeEvent.pointerType) onTap()
    }}>
    <span className="activity-gesture-hint" id={hintId}>
      <strong>{busy ? 'Atualizando…' : ready ? 'Solte para concluir' : hint}</strong>
      {holdHint && !ready && !busy && <small>{holdHint}</small>}
      <span className="activity-hold-progress" aria-hidden="true" />
    </span>
  </button>
}
