import { NavLink } from 'react-router'
import { readyPages } from '../utils/readyPages.js'
import { CartIcon, CategoriesIcon, HomeIcon, OrdersIcon, ProfileIcon } from './icons.jsx'

function BarLink({ to, icon, children }) {
  return (
    <li className="flex-1">
      <NavLink
        to={to}
        end={to === '/'}
        className={({ isActive }) =>
          `flex flex-col items-center gap-0.5 border-t-3 pt-1.5 pb-2 text-xs ${
            isActive ? 'border-marigold font-semibold' : 'border-transparent text-ink-soft'
          }`
        }
      >
        {icon}
        {children}
      </NavLink>
    </li>
  )
}

// The bar at the bottom of the screen, on phones only.
function BottomBar({ cartCount = 0 }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex">
        <BarLink to="/" icon={<HomeIcon />}>
          Home
        </BarLink>
        <BarLink to="/categories" icon={<CategoriesIcon />}>
          Categories
        </BarLink>
        {readyPages.cart && (
          <BarLink to="/cart" icon={<CartIcon />}>
            Cart ({cartCount})
          </BarLink>
        )}
        {/* My Orders keeps this place until the Profile page exists. */}
        {readyPages.profile ? (
          <BarLink to="/profile" icon={<ProfileIcon />}>
            Profile
          </BarLink>
        ) : (
          <BarLink to="/orders" icon={<OrdersIcon />}>
            My Orders
          </BarLink>
        )}
      </ul>
    </nav>
  )
}

export default BottomBar
