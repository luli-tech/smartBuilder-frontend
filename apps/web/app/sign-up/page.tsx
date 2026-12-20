import type { Metadata } from 'next'
import { AuthPanel } from '../components/auth-panel'

export const metadata: Metadata = {
  title: 'Create account · SmartBuilder',
  description: 'Create a SmartBuilder account for your team.',
}

export default function SignUpPage() {
  return <AuthPanel mode="sign-up" />
}
