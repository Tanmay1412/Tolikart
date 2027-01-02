import { Link } from 'react-router'
import { CATEGORIES } from '../utils/categories.js'
import { readyPages } from '../utils/readyPages.js'

const GITHUB = 'https://github.com/Tanmay1412/Tolikart'

const linkClass = 'inline-block py-1 text-white/80 hover:text-white hover:underline'

function Footer() {
  return (
    // The extra space at the bottom keeps it clear of the phone bar.
    <footer className="mt-16 bg-ink pb-16 text-white md:pb-0 [&_:focus-visible]:outline-marigold">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-10 md:grid-cols-4">
        <div className="col-span-2">
          <p className="font-display text-xl font-bold">Tolikart</p>
          <p className="mt-2 max-w-md text-white/80">
            This is a demo store. Products and starting group numbers are sample data, and payments
            are simulated, so no real money is taken and nothing is delivered.
          </p>
        </div>

        <nav aria-label="Shop by category">
          <h2 className="font-semibold">Shop</h2>
          <ul className="mt-2">
            {CATEGORIES.map(({ name, slug }) => (
              <li key={slug}>
                <Link to={`/category/${slug}`} className={linkClass}>
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="More links">
          <h2 className="font-semibold">Tolikart</h2>
          <ul className="mt-2">
            <li>
              <Link to="/orders" className={linkClass}>
                My Orders
              </Link>
            </li>
            {readyPages.sell && (
              <li>
                <Link to="/sell" className={linkClass}>
                  Sell on Tolikart
                </Link>
              </li>
            )}
            <li>
              <a href={GITHUB} className={linkClass}>
                Code on GitHub
              </a>
            </li>
            <li>
              <a href={`${GITHUB}/blob/main/docs/CREDITS.md`} className={linkClass}>
                Photo credits
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  )
}

export default Footer
