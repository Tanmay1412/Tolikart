const BEADS = 10

// Ten beads on a string that fill up towards the next price.
// percent - 0 to 100. A bead fills only when its full 10% is reached, so the
// last one stays empty until the price really drops.
function GroupBeads({ percent, size = 'size-2.5' }) {
  const filled = Math.floor(percent / BEADS)

  return (
    <div
      role="progressbar"
      aria-label="Progress to the next price"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.floor(percent)}
      className="relative flex items-center justify-between"
    >
      <span className="absolute inset-x-1 h-0.5 bg-line" />
      {Array.from({ length: BEADS }, (_, index) => (
        <span
          key={index}
          className={`relative rounded-full border-2 ${size} ${
            index < filled ? 'border-marigold bg-marigold' : 'border-line bg-white'
          }`}
        />
      ))}
    </div>
  )
}

export default GroupBeads
