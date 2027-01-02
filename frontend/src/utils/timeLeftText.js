import { getTimeLeft } from './getTimeLeft.js'

// A short time for cards: "3d 4h left", "4h 12m left", "12m left" or "Ended".
export function timeLeftText(endsAt, now) {
  const timeLeft = getTimeLeft(endsAt, now)
  if (timeLeft === null) return 'Ended'

  const days = Math.floor(timeLeft.hours / 24)
  const hours = timeLeft.hours % 24
  const { minutes } = timeLeft

  if (days > 0) return `${days}d ${hours}h left`
  if (hours > 0) return `${hours}h ${minutes}m left`
  return minutes > 0 ? `${minutes}m left` : 'Under 1m left'
}
