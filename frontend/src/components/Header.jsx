import { Link } from 'react-router'

// user is undefined while we're still checking, and null when nobody is logged in.
function Header({ user, onLogOut }) {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div>
          <h1 className="text-2xl font-bold text-emerald-600">
            <Link to="/">Tolikart</Link>
          </h1>
          <p className="text-sm text-gray-500">Shop together, pay less.</p>
        </div>

        <nav className="flex items-center gap-4 text-sm font-medium">
          {user === null && (
            <>
              <Link to="/login" className="text-emerald-600 hover:underline">
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700"
              >
                Sign up
              </Link>
            </>
          )}

          {user && (
            <>
              <span className="text-gray-700">
                Hi, {user.name}
                {user.isAdmin && (
                  <Link
                    to="/admin"
                    className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700 hover:underline"
                  >
                    Admin
                  </Link>
                )}
              </span>
              <Link to="/orders" className="text-emerald-600 hover:underline">
                My orders
              </Link>
              <button
                type="button"
                onClick={onLogOut}
                className="cursor-pointer text-emerald-600 hover:underline"
              >
                Log out
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}

export default Header
