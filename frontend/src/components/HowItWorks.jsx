const STEPS = [
  {
    title: 'Join',
    text: 'Pay the first group price to take your place in a deal. One item per person.',
  },
  {
    title: 'Share',
    text: 'Send the deal to friends and family. Every paid order brings the next price closer.',
  },
  {
    title: 'Everyone pays the lower price',
    text: 'If the group is big enough when the timer ends, you get the difference back. If too few people join, you get a full refund.',
  },
]

function HowItWorks() {
  return (
    <section className="mt-14 border-t border-line pt-10 md:mt-20">
      <h2 className="text-2xl font-bold">How group buying works</h2>
      <ol className="mt-5 grid gap-6 md:grid-cols-3 md:gap-10">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="flex gap-4">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-marigold font-display text-xl font-bold"
            >
              {index + 1}
            </span>
            <div>
              <h3 className="text-lg leading-10 font-bold md:leading-tight">{title}</h3>
              <p className="text-ink-soft md:mt-1">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default HowItWorks
