import type { Metadata } from 'next'
import { AuthPanel } from '../components/auth-panel'

export const metadata: Metadata = {
  title: 'Choose a new password · SmartBuilder',
  description: 'Choose a new password for your SmartBuilder account.',
}

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams
  const token = Array.isArray(params.token) ? params.token[0] : params.token
  return <AuthPanel mode="reset-password" token={token} />
}
