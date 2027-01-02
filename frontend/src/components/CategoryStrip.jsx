import { Link } from 'react-router'
import { CATEGORIES } from '../utils/categories.js'

// The row of category pictures at the top of the home page.
function CategoryStrip() {
  return (
    <nav aria-label="Shop by category">
      <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 py-1 md:mx-0 md:grid md:grid-cols-6 md:gap-5 md:overflow-visible md:px-0">
        {CATEGORIES.map(({ name, slug, image }) => (
          <li key={slug} className="w-19 shrink-0 md:w-auto">
            <Link
              to={`/category/${slug}`}
              className="group flex flex-col items-center gap-1.5 rounded-xl text-center md:flex-row md:gap-3 md:border md:border-line md:p-2 md:text-left md:hover:border-ink"
            >
              <img
                src={image}
                alt=""
                width="800"
                height="800"
                className="size-16 rounded-xl bg-mist object-cover md:size-14 md:rounded-lg"
              />
              <span className="text-sm leading-tight font-medium group-hover:underline md:text-base md:leading-tight">
                {name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default CategoryStrip
