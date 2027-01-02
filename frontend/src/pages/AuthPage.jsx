import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { logIn, signUp } from '../api/auth.js'
import { inputClass } from '../utils/inputClass.js'
import { mainButton, textLink } from '../utils/buttons.js'

// The login page, or the sign up page when isSignUp is true.
function AuthPage({ isSignUp = false, user, onLogin }) {
  // Set when a page like checkout sent the visitor here to log in first.
  const { state } = useLocation()
  const [error, setError] = useState(null)
  const [isSending, setIsSending] = useState(false)

  // Already logged in, or just finished logging in: go back, or to the deals.
  if (user) {
    return <Navigate to={state?.from ?? '/'} replace />
  }

  const title = isSignUp ? 'Sign up' : 'Log in'

  async function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))

    setError(null)
    setIsSending(true)
    try {
      onLogin(await (isSignUp ? signUp(form) : logIn(form)))
    } catch (sendError) {
      setError(sendError.message)
      setIsSending(false)
    }
  }

  return (
    <div className="mx-auto mt-6 max-w-md rounded-xl border border-line bg-white p-6">
      <title>{`${title} | Tolikart`}</title>
      <h1 className="text-3xl font-bold">{title}</h1>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {isSignUp && (
          <label className="block text-sm font-medium text-ink">
            Name
            <input name="name" required maxLength={100} autoComplete="name" className={inputClass} />
          </label>
        )}

        <label className="block text-sm font-medium text-ink">
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-ink">
          Password{isSignUp && ' (at least 8 characters)'}
          <input
            name="password"
            type="password"
            required
            minLength={isSignUp ? 8 : undefined}
            maxLength={128}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            className={inputClass}
          />
        </label>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSending}
          className={`w-full ${mainButton}`}
        >
          {isSending ? 'Please wait…' : title}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-ink-soft">
        {isSignUp ? 'Already have an account? ' : 'New to Tolikart? '}
        <Link
          to={isSignUp ? '/login' : '/signup'}
          state={state}
          className={textLink}
        >
          {isSignUp ? 'Log in' : 'Sign up'}
        </Link>
      </p>
    </div>
  )
}

export default AuthPage
