'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Command, Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react'

type AuthMode = 'sign-in' | 'sign-up' | 'forgot-password' | 'reset-password'
type AuthPanelProps = { mode: AuthMode; token?: string }

type APIError = { error?: { message?: string } }

const copy = {
  'sign-in': { eyebrow: 'WELCOME BACK', title: 'Sign in to your workspace', description: 'Pick up where your team left off.', action: 'Sign in', pending: 'Signing in…' },
  'sign-up': { eyebrow: 'GET STARTED', title: 'Create your account', description: 'Bring your mobile builds and releases into one calm workspace.', action: 'Create account', pending: 'Creating account…' },
  'forgot-password': { eyebrow: 'ACCOUNT RECOVERY', title: 'Reset your password', description: 'Enter your account email to request a password reset.', action: 'Request reset link', pending: 'Checking recovery…' },
  'reset-password': { eyebrow: 'ACCOUNT RECOVERY', title: 'Choose a new password', description: 'Set a new password for your SmartBuilder account.', action: 'Save new password', pending: 'Updating password…' },
} as const

async function requestAuth(path: string, payload: Record<string, string>) {
  const response = await fetch(`/api/v1/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  })
  const result = await response.json().catch(() => ({})) as APIError
  if (!response.ok) throw new Error(result.error?.message || 'We couldn’t complete that request. Please try again.')
  return result
}

export function AuthPanel({ mode, token }: AuthPanelProps) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const content = copy[mode]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'sign-in') {
        await requestAuth('login', { email, password })
        router.push('/')
        router.refresh()
        return
      }
      if (mode === 'sign-up') {
        await requestAuth('signup', { name, email, password })
        router.push('/')
        router.refresh()
        return
      }
      if (mode === 'reset-password') {
        await requestAuth('password/reset', { token: token ?? '', password })
        setNotice('Your password has been updated. Sign in with your new password.')
        return
      }
      await requestAuth('password/forgot', { email })
      setNotice('If an account matches that address, recovery instructions will be sent.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'We couldn’t complete that request. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="SmartBuilder introduction">
        <Link className="auth-brand" href="/sign-in" aria-label="SmartBuilder sign in">
          <span className="auth-brand-mark"><Command aria-hidden="true" size={18} strokeWidth={2.4} /></span>
          <span>smart<span>builder</span></span>
        </Link>
        <div className="auth-story-content">
          <div className="auth-kicker"><span className="auth-kicker-dot" /> BUILT FOR TEAMS THAT SHIP</div>
          <h1>Every release,<br />in good hands.</h1>
          <p>One workspace for the builds, checks, and handoffs that move your mobile apps forward.</p>
        </div>
        <div className="auth-story-foot"><span>© 2026 SmartBuilder</span><span>Secure workspace access</span></div>
      </section>

      <section className="auth-form-side" aria-labelledby="auth-heading">
        <div className="auth-mobile-brand"><span className="auth-brand-mark"><Command aria-hidden="true" size={18} strokeWidth={2.4} /></span><span>smart<span>builder</span></span></div>
        <div className="auth-form-wrap">
          {(mode === 'forgot-password' || mode === 'reset-password') && <Link href="/sign-in" className="auth-back"><ArrowLeft size={15} /> Back to sign in</Link>}
          <div className="auth-form-heading">
            <span className="auth-eyebrow">{content.eyebrow}</span>
            <h2 id="auth-heading">{content.title}</h2>
            <p>{content.description}</p>
          </div>
          {(mode === 'sign-in' || mode === 'sign-up') && (
            <div className="auth-mode-switch" aria-label="Authentication options">
              <Link href="/sign-in" aria-current={mode === 'sign-in' ? 'page' : undefined} className={mode === 'sign-in' ? 'auth-mode-active' : ''}>Sign in</Link>
              <Link href="/sign-up" aria-current={mode === 'sign-up' ? 'page' : undefined} className={mode === 'sign-up' ? 'auth-mode-active' : ''}>Create account</Link>
            </div>
          )}
          <form className="auth-form" onSubmit={submit}>
            {mode === 'sign-up' && <label className="auth-field"><span>Full name</span><input autoComplete="name" name="name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} placeholder="Jordan Davis" required /></label>}
            {mode !== 'reset-password' && <label className="auth-field"><span>Email address</span><input autoComplete="email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} placeholder="you@company.com" required /></label>}
            {mode !== 'forgot-password' && <label className="auth-field"><span>Password{mode === 'sign-up' && <small>At least 12 characters</small>}</span><span className="auth-password-control"><input autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} name="password" type={passwordVisible ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === 'sign-up' ? 12 : undefined} maxLength={72} placeholder={mode === 'sign-up' ? 'Create a strong password' : 'Enter your password'} required /><button type="button" onClick={() => setPasswordVisible((visible) => !visible)} aria-label={passwordVisible ? 'Hide password' : 'Show password'} aria-pressed={passwordVisible}>{passwordVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}</button></span></label>}
            {mode === 'sign-in' && <div className="auth-inline-link"><Link href="/forgot-password">Forgot password?</Link></div>}
            {(mode === 'forgot-password' || mode === 'reset-password') && <div className="auth-recovery-note"><span className="auth-note-mark"><ShieldCheck size={15} /></span><p>Email delivery is not configured yet. Recovery requests will fail safely until a sender is connected.</p></div>}
            {mode === 'reset-password' && !token && <p className="auth-message auth-message-error" role="alert">This reset link is missing its token. Request a new link when recovery is available.</p>}
            {error && <p className="auth-message auth-message-error" role="alert">{error}</p>}
            {notice && <p className="auth-message auth-message-success" role="status">{notice}</p>}
            <button className="auth-submit" type="submit" disabled={pending || (mode === 'reset-password' && !token)}>
              {pending ? <LoaderCircle className="auth-spinner" size={16} /> : null}
              <span>{pending ? content.pending : content.action}</span>
              {!pending && <ArrowRight size={15} />}
            </button>
          </form>
          {(mode === 'sign-in' || mode === 'sign-up') && (
            <a
              className="secondary-button"
              href="/api/v1/auth/google/start"
              style={{ width: '100%', justifyContent: 'center', marginTop: '10px', textDecoration: 'none' }}
            >
              <span>Continue with Google</span>
            </a>
          )}
          {mode === 'sign-in' && <p className="auth-switch-copy">New to SmartBuilder? <Link href="/sign-up">Create an account <ArrowRight size={13} /></Link></p>}
          {mode === 'sign-up' && <><div className="auth-recovery-note"><span className="auth-note-mark"><ShieldCheck size={15} /></span><p>Email verification and password recovery are unavailable until an email sender is configured. Accounts can still be created without email ownership verification.</p></div><p className="auth-terms">By creating an account, you agree to the terms of service and privacy policy.</p></>}
          {(mode === 'forgot-password' || mode === 'reset-password') && <p className="auth-switch-copy">Remembered your password? <Link href="/sign-in">Sign in <ArrowRight size={13} /></Link></p>}
        </div>
        <div className="auth-form-foot"><span>Protected with encrypted sessions</span><span>Help center <ArrowRight size={12} /></span></div>
      </section>
    </main>
  )
}
