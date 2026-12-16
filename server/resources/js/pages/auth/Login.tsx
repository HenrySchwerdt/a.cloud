import { Head } from '@inertiajs/react'
import type { LoginOptions } from '@/types/api'
import { LoginForm } from '@/features/auth'

export default function Login({ login }: { login: LoginOptions }) {
  return (
    <>
      <Head title="a.cloud" />
      <LoginForm login={login} />
    </>
  )
}
