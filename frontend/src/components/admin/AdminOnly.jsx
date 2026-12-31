import { Link, Navigate, Outlet, useLocation } from 'react-router'

// Shows the admin pages to admins only. This is for convenience: the real check is on
// the backend, which refuses every admin request from anyone else.
// user is undefined while we're still checking, and null when nobody is logged in.
function AdminOnly({ user }) {
  const { pathname } = useLocation()

  if (user === undefined) {
    return <p className="mt-10 text-center text-gray-500">Loading…</p>
  }

  // Log in first, then come back here.
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }

  if (!user.isAdmin) {
    return (
      <div className="mt-10 text-center">
        <h2 className="text-2xl font-semibold text-gray-900">Admins only</h2>
        <p className="mt-2 text-gray-500">Your account can't open this page.</p>
        <Link to="/" className="mt-4 inline-block font-medium text-emerald-600 hover:underline">
          ← Back to all deals
        </Link>
      </div>
    )
  }

  return <Outlet />
}

export default AdminOnly
