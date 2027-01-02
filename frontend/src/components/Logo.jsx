import { Link } from 'react-router'

// Three dots, one group ("toli"). The same mark is in public/favicon.svg.
function Logo() {
  return (
    <Link to="/" aria-label="Tolikart home" className="flex shrink-0 items-center gap-1.5">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-6 md:size-7">
        <circle cx="16" cy="9" r="6.5" className="fill-marigold" />
        <circle cx="8.5" cy="21.5" r="6.5" className="fill-ink" />
        <circle cx="23.5" cy="21.5" r="6.5" className="fill-marigold" />
      </svg>
      <span className="font-display text-xl leading-none font-bold md:text-2xl">Tolikart</span>
    </Link>
  )
}

export default Logo
