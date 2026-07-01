import { Layout } from '@/components'
import { AccountPage } from '@/features/account'
import { useOnline } from '@/lib'
import { OfflineBanner, ToastProvider, ToastViewport, UpdatePrompt } from '@internal/ui'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAppInit } from './use-app-init'

export function App() {
  useAppInit()
  const online = useOnline()
  if (!online) return <OfflineBanner />
  return (
    <ToastProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/account" replace />} />
          <Route path="/account" element={<AccountPage />} />
        </Routes>
      </Layout>
      <UpdatePrompt />
      <ToastViewport />
    </ToastProvider>
  )
}
