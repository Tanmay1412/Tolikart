import { useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigationType } from 'react-router'
import { getMe, logOut } from './api/auth.js'
import AdminOnly from './components/admin/AdminOnly.jsx'
import BottomBar from './components/BottomBar.jsx'
import Footer from './components/Footer.jsx'
import Navbar from './components/Navbar.jsx'
import NotFound from './components/NotFound.jsx'
import AdminDealPage from './pages/admin/AdminDealPage.jsx'
import AdminPage from './pages/admin/AdminPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import CategoriesPage from './pages/CategoriesPage.jsx'
import CategoryPage from './pages/CategoryPage.jsx'
import CheckoutPage from './pages/CheckoutPage.jsx'
import DealPage from './pages/DealPage.jsx'
import HomePage from './pages/HomePage.jsx'
import MyOrdersPage from './pages/MyOrdersPage.jsx'
import PaymentPage from './pages/PaymentPage.jsx'
import SearchPage from './pages/SearchPage.jsx'

function App() {
  // undefined = still checking, null = nobody is logged in.
  const [user, setUser] = useState(undefined)

  const { pathname } = useLocation()
  const navigationType = useNavigationType()

  // A new page starts at the top. Going back (POP) keeps the old place.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigationType])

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
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3"
      >
        Skip to the page
      </a>
      <Navbar user={user} onLogOut={handleLogOut} />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 outline-none md:py-7">
        {/* Routes shows the one page whose path matches the URL. */}
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/category/:name" element={<CategoryPage />} />
          <Route path="/search" element={<SearchPage />} />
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
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <Footer />
      <BottomBar />
    </div>
  )
}

export default App
