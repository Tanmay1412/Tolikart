import { mainButton } from '../utils/buttons.js'

function LoadError({ error, onTryAgain }) {
  return (
    <div role="alert" className="py-16 text-center">
      <p className="text-lg font-semibold">The deals didn't load.</p>
      <p className="mt-1 text-ink-soft">{error}</p>
      <button type="button" onClick={onTryAgain} className={`mt-4 ${mainButton}`}>
        Try again
      </button>
    </div>
  )
}

export default LoadError
