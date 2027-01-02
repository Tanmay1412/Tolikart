import { useEffect, useState } from 'react'
import { NavLink } from 'react-router'
import { getAllDeals, getProducts } from '../../api/admin.js'
import DealsSection from '../../components/admin/DealsSection.jsx'
import ProductsSection from '../../components/admin/ProductsSection.jsx'
import { SkeletonList } from '../../components/Skeletons.jsx'

const tabClass = ({ isActive }) =>
  `border-b-2 px-1 pb-2 font-medium ${
    isActive
      ? 'border-marigold'
      : 'border-transparent text-ink-soft hover:text-ink'
  }`

// section - 'deals' or 'products'
function AdminPage({ section }) {
  // { deals, products }, or null while loading.
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  // Saving something adds 1, which loads everything again.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // Ignore an answer that arrives after the page has closed.
    let ignore = false

    Promise.all([getAllDeals(), getProducts()])
      .then(([deals, products]) => {
        if (!ignore) setData({ deals, products })
      })
      .catch((loadError) => {
        if (!ignore) setError(loadError.message)
      })

    return () => {
      ignore = true
    }
  }, [version])

  const reload = () => setVersion(version + 1)

  return (
    <>
      <title>Admin | Tolikart</title>
      <h1 className="text-3xl font-bold">Admin</h1>
      <nav className="mt-4 mb-4 flex gap-6 border-b border-line">
        <NavLink to="/admin" end className={tabClass}>
          Deals
        </NavLink>
        <NavLink to="/admin/products" className={tabClass}>
          Products
        </NavLink>
      </nav>

      {error ? (
        <p className="mt-10 text-center font-semibold text-red-600">
          Something went wrong: {error}
        </p>
      ) : data === null ? (
        <SkeletonList label="Loading…" />
      ) : section === 'products' ? (
        <ProductsSection products={data.products} onChanged={reload} />
      ) : (
        <DealsSection deals={data.deals} products={data.products} onChanged={reload} />
      )}
    </>
  )
}

export default AdminPage
