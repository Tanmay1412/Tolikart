import { useNavigate, useSearchParams } from 'react-router'
import { SearchIcon } from './icons.jsx'

// Pressing Enter, or the button, opens the search page: /search?q=lamp
function SearchBox() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // Only the search page has ?q=, so the box is empty on every other page.
  const searched = params.get('q') ?? ''

  function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault()
    const text = new FormData(event.currentTarget).get('q').trim()
    if (text) navigate(`/search?q=${encodeURIComponent(text)}`)
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex min-w-0 flex-1 items-center rounded-lg border border-ink-soft bg-white focus-within:border-ink focus-within:ring-2 focus-within:ring-marigold"
    >
      <input
        // A new key makes a new input, so it follows the address when you go back.
        key={searched}
        name="q"
        type="search"
        defaultValue={searched}
        maxLength={100}
        aria-label="Search products"
        placeholder="Search"
        className="h-10 min-w-0 flex-1 rounded-lg px-3 outline-none md:h-11 md:px-4"
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-mist md:h-11 md:w-12"
      >
        <SearchIcon className="size-5" />
      </button>
    </form>
  )
}

export default SearchBox
