import { Routes, Route } from 'react-router'
import Header from './components/Header.jsx'
import ProductListPage from './pages/ProductListPage.jsx'
import DealPage from './pages/DealPage.jsx'

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="mx-auto max-w-6xl px-4 py-6">
        {/* Routes shows the one page whose path matches the URL. */}
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/deals/:id" element={<DealPage />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
