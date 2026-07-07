import { Layout } from '@/components'
import { HomePage } from '@/features/home'
import { useOnline } from '@/lib'
import { OfflineBanner, ToastProvider, ToastViewport, UpdatePrompt } from '@internal/ui'
import { Route, Routes } from 'react-router-dom'
import { useAppInit } from './use-app-init'

export function App() {
  useAppInit()
  const online = useOnline()
  if (!online) return <OfflineBanner />
  return (
    <ToastProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
        </Routes>
      </Layout>
      <UpdatePrompt />
      <ToastViewport />
    </ToastProvider>
  )
}
