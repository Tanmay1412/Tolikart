import { useEffect, useState } from 'react'
import { getTimeLeft } from '../utils/getTimeLeft.js'

// 7 -> "07"
function twoDigits(number) {
  return String(number).padStart(2, '0')
}

// Shows the time left until endsAt (milliseconds) and updates every second.
function Countdown({ endsAt }) {
  const [now, setNow] = useState(() => Date.now())

  const timeLeft = getTimeLeft(endsAt, now)
  const hasEnded = timeLeft === null

  useEffect(() => {
    // Nothing left to count once the deal is over.
    if (hasEnded) return

    const timerId = setInterval(() => setNow(Date.now()), 1000)

    // Cleanup: React runs this when the deal ends or the user leaves the page.
    return () => clearInterval(timerId)
  }, [hasEnded])

  if (hasEnded) {
    return <p className="font-semibold">Deal ended</p>
  }

  const days = Math.floor(timeLeft.hours / 24)

  return (
    <div>
      <p className="text-sm text-ink-soft">Deal ends in</p>
      <p className="text-2xl font-semibold tabular-nums">
        {days > 0 && `${days}d `}
        {twoDigits(timeLeft.hours % 24)}:{twoDigits(timeLeft.minutes)}:{twoDigits(timeLeft.seconds)}
      </p>
    </div>
  )
}

export default Countdown
