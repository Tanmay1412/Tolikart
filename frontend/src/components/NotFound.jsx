import { Link } from 'react-router'
import { mainButton } from '../utils/buttons.js'

function NotFound({ title = 'Page not found', text = 'Please check the address.' }) {
  return (
    <div className="py-16 text-center">
      <title>{`${title} | Tolikart`}</title>
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-ink-soft">{text}</p>
      <Link to="/" className={`mt-5 ${mainButton}`}>
        See all deals
      </Link>
    </div>
  )
}

export default NotFound
