import { Link } from 'react-router'
import { CATEGORIES } from '../utils/categories.js'

// Every category with its picture. The phone bar links here.
function CategoriesPage() {
  return (
    <>
      <title>Categories | Tolikart</title>
      <h1 className="text-3xl font-bold">Categories</h1>
      <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
        {CATEGORIES.map(({ name, slug, image }) => (
          <li key={slug}>
            <Link
              to={`/category/${slug}`}
              className="group block overflow-hidden rounded-xl border border-line hover:border-ink"
            >
              <img
                src={image}
                alt=""
                width="800"
                height="800"
                className="aspect-square w-full bg-mist object-cover"
              />
              <span className="block p-3 text-lg font-semibold group-hover:underline">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

export default CategoriesPage
