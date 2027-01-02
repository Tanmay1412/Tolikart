import { useEffect, useRef, useState } from 'react'

// A button that opens a list of links.
// It closes after a choice, on Escape, and when the focus or a click goes elsewhere.
//
// label     - what the button shows
// name      - what screen readers call the button, if the label is only an icon
// alignment - the side of the button the list lines up with
function Menu({ label, name, alignment = 'left-0', buttonClass = '', children }) {
  const [isOpen, setIsOpen] = useState(false)
  const box = useRef(null)
  const button = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    function closeIfOutside(event) {
      if (!box.current.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeIfOutside)
    return () => document.removeEventListener('pointerdown', closeIfOutside)
  }, [isOpen])

  function handleKeyDown(event) {
    if (event.key !== 'Escape' || !isOpen) return
    setIsOpen(false)
    button.current.focus()
  }

  // relatedTarget is where the focus goes next. It's null after a click on
  // something that can't be focused, which the effect above takes care of.
  function handleBlur(event) {
    if (event.relatedTarget && !box.current.contains(event.relatedTarget)) setIsOpen(false)
  }

  return (
    <div ref={box} onKeyDown={handleKeyDown} onBlur={handleBlur} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        aria-label={name}
        onClick={() => setIsOpen(!isOpen)}
        className={`flex cursor-pointer items-center gap-1.5 rounded-lg font-medium ${buttonClass}`}
      >
        {label}
      </button>

      {isOpen && (
        // A click on any link or button inside also closes the menu.
        <ul
          onClick={() => setIsOpen(false)}
          className={`absolute top-full z-40 mt-2 w-56 rounded-xl border border-line bg-white p-2 shadow-lg ${alignment}`}
        >
          {children}
        </ul>
      )}
    </div>
  )
}

// The look of each link or button in a menu.
export const menuItem =
  'block w-full cursor-pointer rounded-lg px-3 py-2.5 text-left font-medium hover:bg-mist'

export default Menu
