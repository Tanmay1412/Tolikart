// Converts between what an admin types and what the backend expects.

// "800" -> 80000, "1,299" -> 129900, "799.50" -> 79950. Returns null if it isn't a price.
// It works on the text, not on decimals, so no paise get lost.
export function rupeesToPaise(text) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim().replaceAll(',', ''))
  if (!match) return null

  const [, rupees, paise = ''] = match
  return Number(rupees) * 100 + Number(paise.padEnd(2, '0'))
}

// 80000 -> "800", 79950 -> "799.50"
export function paiseToRupees(paise) {
  const rest = paise % 100
  const rupees = String((paise - rest) / 100)
  return rest === 0 ? rupees : `${rupees}.${String(rest).padStart(2, '0')}`
}

// A date -> "2027-01-05T18:30", in the admin's own time zone, for a date and time field.
export function toDateTimeField(date) {
  const two = (number) => String(number).padStart(2, '0')
  const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-')
  return `${day}T${two(date.getHours())}:${two(date.getMinutes())}`
}
