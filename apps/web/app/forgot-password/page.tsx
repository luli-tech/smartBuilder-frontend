import type { Metadata } from 'next'
import { AuthPanel } from '../components/auth-panel'

export const metadata: Metadata = {
  title: 'Password recovery · SmartBuilder',
  description: 'Request access recovery for your SmartBuilder account.',
}

export default function ForgotPasswordPage() {
  return <AuthPanel mode="forgot-password" />
}
