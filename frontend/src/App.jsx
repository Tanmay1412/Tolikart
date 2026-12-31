import { useEffect, useState } from 'react'
import { Routes, Route } from 'react-router'
import { getMe, logOut } from './api/auth.js'
import AdminOnly from './components/admin/AdminOnly.jsx'
import Header from './components/Header.jsx'
import AdminDealPage from './pages/admin/AdminDealPage.jsx'
import AdminPage from './pages/admin/AdminPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import CheckoutPage from './pages/CheckoutPage.jsx'
import MyOrdersPage from './pages/MyOrdersPage.jsx'
import PaymentPage from './pages/PaymentPage.jsx'
import ProductListPage from './pages/ProductListPage.jsx'
import DealPage from './pages/DealPage.jsx'

function App() {
  // undefined = still checking, null = nobody is logged in.
  const [user, setUser] = useState(undefined)

  // Ask the backend who is logged in, once, when the site opens.
  useEffect(() => {
    // If someone logs in before this answer arrives, keep their login.
    const keepNewer = (answer) => (current) => (current === undefined ? answer : current)

    getMe()
      .then((loadedUser) => setUser(keepNewer(loadedUser)))
      // Browsing works without a login, so treat an error as "not logged in".
      .catch(() => setUser(keepNewer(null)))
  }, [])

  async function handleLogOut() {
    try {
      await logOut()
      setUser(null)
    } catch {
      // The cookie still works, so don't pretend the user is logged out.
      window.alert('Could not log out. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <p className="bg-emerald-50 px-4 py-1 text-center text-xs text-emerald-800">
        Demo store: starting numbers are sample data
      </p>
      <Header user={user} onLogOut={handleLogOut} />

      <main className="mx-auto max-w-6xl px-4 py-6">
        {/* Routes shows the one page whose path matches the URL. */}
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/deals/:id" element={<DealPage />} />
          <Route path="/deals/:id/checkout" element={<CheckoutPage user={user} />} />
          <Route path="/orders" element={<MyOrdersPage user={user} />} />
          <Route path="/orders/:id/pay" element={<PaymentPage user={user} />} />
          {/* AdminOnly decides whether the pages inside it are shown. */}
          <Route path="/admin" element={<AdminOnly user={user} />}>
            <Route index element={<AdminPage section="deals" />} />
            <Route path="products" element={<AdminPage section="products" />} />
            <Route path="deals/:id" element={<AdminDealPage />} />
          </Route>
          {/* Different keys, so an error on one page doesn't stay on the other. */}
          <Route path="/login" element={<AuthPage key="login" user={user} onLogin={setUser} />} />
          <Route
            path="/signup"
            element={<AuthPage key="signup" isSignUp user={user} onLogin={setUser} />}
          />
        </Routes>
      </main>
    </div>
  )
}

export default App
