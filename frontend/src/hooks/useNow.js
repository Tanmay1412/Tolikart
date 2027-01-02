import { useEffect, useState } from 'react'

// The current time in milliseconds, updated every `interval` milliseconds.
export function useNow(interval) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timerId = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(timerId)
  }, [interval])

  return now
}
