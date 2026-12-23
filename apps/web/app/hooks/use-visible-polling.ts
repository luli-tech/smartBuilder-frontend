'use client'

import { useEffect, useRef } from 'react'

type VisiblePollingOptions = {
  immediate?: boolean
}

/**
 * Polls only while the page is visible. Browser background tabs throttle timers,
 * so pausing them avoids a burst of requests and UI updates when the user returns.
 */
export function useVisiblePolling(
  callback: () => void | Promise<void>,
  delay: number | null,
  { immediate = true }: VisiblePollingOptions = {},
) {
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    if (delay === null) return

    let cancelled = false
    let running = false
    let timer: number | undefined

    const clearTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer)
      timer = undefined
    }

    const schedule = () => {
      clearTimer()
      if (cancelled || document.visibilityState !== 'visible') return
      timer = window.setTimeout(() => void run(), delay)
    }

    const run = async () => {
      if (cancelled || running || document.visibilityState !== 'visible') return
      running = true
      try {
        await callbackRef.current()
      } finally {
        running = false
        schedule()
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') clearTimer()
      else schedule()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    if (immediate && document.visibilityState === 'visible') void run()
    else schedule()

    return () => {
      cancelled = true
      clearTimer()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [delay, immediate])
}
