import { Link } from 'react-router'
import { CATEGORIES } from '../utils/categories.js'
import { readyPages } from '../utils/readyPages.js'
import { ArrowDownIcon, CartIcon, ProfileIcon } from './icons.jsx'
import Logo from './Logo.jsx'
import Menu, { menuItem } from './Menu.jsx'
import SearchBox from './SearchBox.jsx'

const barLink = 'hidden items-center gap-1.5 rounded-lg px-2 py-2 font-medium hover:bg-mist md:flex'

// The bar at the top of every page. On phones, Categories and Cart are in the
// bar at the bottom instead (see BottomBar.jsx).
//
// user      - undefined while we're still checking, and null when nobody is logged in
// cartCount - how many items are in the cart
function Navbar({ user, cartCount = 0, onLogOut }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 md:gap-5 md:py-3">
        <Logo />

        <nav aria-label="Categories" className="hidden md:block">
          <Menu
            label={
              <>
                Categories <ArrowDownIcon className="size-4" />
              </>
            }
            buttonClass="px-2 py-2 hover:bg-mist"
          >
            {CATEGORIES.map(({ name, slug }) => (
              <li key={slug}>
                <Link to={`/category/${slug}`} className={menuItem}>
                  {name}
                </Link>
              </li>
            ))}
          </Menu>
        </nav>

        <SearchBox />

        {readyPages.sell && (
          <Link to="/sell" className={barLink}>
            Sell on Tolikart
          </Link>
        )}

        {readyPages.cart && (
          <Link to="/cart" className={barLink}>
            <CartIcon /> My Cart ({cartCount})
          </Link>
        )}

        {user === null && (
          <Link
            to="/login"
            className="shrink-0 rounded-lg border border-ink px-3 py-2 leading-5 font-semibold hover:bg-mist md:px-5"
          >
            Log in
          </Link>
        )}

        {user && (
          <nav aria-label="Your account">
            <Menu
              name={`Account: ${user.name}`}
              alignment="right-0"
              buttonClass="h-10 px-1 hover:bg-mist md:px-2"
              label={
                <>
                  <ProfileIcon />
                  <span className="hidden max-w-32 truncate md:block">{user.name}</span>
                  <ArrowDownIcon className="hidden size-4 md:block" />
                </>
              }
            >
              {readyPages.profile && (
                <li>
                  <Link to="/profile" className={menuItem}>
                    Profile
                  </Link>
                </li>
              )}
              <li>
                <Link to="/orders" className={menuItem}>
                  My Orders
                </Link>
              </li>
              {user.isAdmin && (
                <li>
                  <Link to="/admin" className={menuItem}>
                    Admin
                  </Link>
                </li>
              )}
              <li>
                <button type="button" onClick={onLogOut} className={menuItem}>
                  Log out
                </button>
              </li>
            </Menu>
          </nav>
        )}
      </div>
    </header>
  )
}

export default Navbar
