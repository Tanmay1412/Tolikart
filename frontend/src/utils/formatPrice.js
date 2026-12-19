// Turns paise (a whole number) into a rupee string for display.
// formatPrice(80000)  -> "₹800"
// formatPrice(129900) -> "₹1,299"
// formatPrice(79950)  -> "₹799.50"
export function formatPrice(paise) {
  const rupees = paise / 100
  const hasPaise = paise % 100 !== 0

  return '₹' + rupees.toLocaleString('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  })
}
