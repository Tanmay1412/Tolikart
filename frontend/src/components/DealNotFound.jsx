import { Link } from 'react-router'

function DealNotFound() {
  return (
    <div className="mt-10 text-center">
      <h2 className="text-2xl font-semibold text-gray-900">Deal not found</h2>
      <p className="mt-2 text-gray-500">This deal doesn't exist. Please check the link.</p>
      <Link to="/" className="mt-4 inline-block font-medium text-emerald-600 hover:underline">
        ← Back to all deals
      </Link>
    </div>
  )
}

export default DealNotFound
