import type { Metadata } from 'next'
import { AuthPanel } from '../components/auth-panel'

export const metadata: Metadata = {
  title: 'Sign in · SmartBuilder',
  description: 'Sign in to your SmartBuilder workspace.',
}

export default function SignInPage() {
  return <AuthPanel mode="sign-in" />
}
