import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { textLink } from '../../utils/buttons.js'
import { SkeletonList } from '../Skeletons.jsx'

// Shows the admin pages to admins only. This is for convenience: the real check is on
// the backend, which refuses every admin request from anyone else.
// user is undefined while we're still checking, and null when nobody is logged in.
function AdminOnly({ user }) {
  const { pathname } = useLocation()

  if (user === undefined) {
    return <SkeletonList label="Loading…" />
  }

  // Log in first, then come back here.
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }

  if (!user.isAdmin) {
    return (
      <div className="mt-10 text-center">
        <h1 className="text-3xl font-bold">Admins only</h1>
        <p className="mt-2 text-ink-soft">Your account can't open this page.</p>
        <Link to="/" className={`mt-4 inline-block ${textLink}`}>
          ← Back to all deals
        </Link>
      </div>
    )
  }

  return <Outlet />
}

export default AdminOnly
