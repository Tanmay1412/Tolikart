import { Link } from 'react-router'
import { formatPrice } from '../utils/formatPrice.js'

// Shows one product. It receives the product object as a prop.
// The whole card is a link to that product's deal page.
function ProductCard({ product }) {
  return (
    <Link
      to={`/deals/${product.id}`}
      className="block overflow-hidden rounded-xl border border-gray-200 bg-white hover:border-emerald-600"
    >
      <img
        src={product.image}
        alt={product.name}
        className="aspect-4/3 w-full object-cover"
      />

      <div className="p-4">
        <p className="text-xs uppercase tracking-wide text-gray-500">{product.category}</p>
        <h2 className="mt-1 font-semibold text-gray-900">{product.name}</h2>

        <p className="mt-3 text-sm text-gray-400 line-through">
          {formatPrice(product.normalPrice)}
        </p>
        <p className="text-lg font-bold text-emerald-600">
          As low as {formatPrice(product.lowestGroupPrice)}
        </p>

        <p className="mt-2 text-sm text-gray-600">{product.peopleJoined} people joined</p>
      </div>
    </Link>
  )
}

export default ProductCard
