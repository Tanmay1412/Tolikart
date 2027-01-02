import { expect, it } from 'vitest'
import { timeLeftText } from './timeLeftText.js'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

it.each([
  [3 * DAY + 4 * HOUR, '3d 4h left'],
  [DAY, '1d 0h left'],
  [DAY - MINUTE, '23h 59m left'],
  [HOUR, '1h 0m left'],
  [HOUR - MINUTE, '59m left'],
  [30 * 1000, 'Under 1m left'],
  [0, 'Ended'],
])('%i milliseconds -> %s', (milliseconds, text) => {
  expect(timeLeftText(milliseconds, 0)).toBe(text)
})
