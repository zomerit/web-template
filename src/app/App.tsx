import { Layout } from '@/components'
import { HomePage } from '@/features/home'
import { useOnline } from '@/lib'
import { NotFoundPage, PublicPage, TourHost } from '@internal/components'
import { OfflineBanner, Toaster, ToastProvider, ToastViewport, UpdatePrompt } from '@internal/ui'
import { Route, Routes } from 'react-router-dom'
import { TOURS } from './tours'
import { useAppInit } from './use-app-init'

export function App() {
  const online = useOnline()
  if (!online) return <OfflineBanner />
  return (
    <ToastProvider>
      <Routes>
        <Route path="/public/*" element={<PublicRoutes />} />
        <Route path="*" element={<SignedInApp />} />
      </Routes>
      <UpdatePrompt />
      <Toaster />
      <ToastViewport />
    </ToastProvider>
  )
}

function SignedInApp() {
  useAppInit()
  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Layout>
      <TourHost tours={TOURS} />
    </>
  )
}

/**
 * Pages for someone who isn't signed in, outside the shell (`web.md`, "Public pages"). Each one
 * shows the one document its link is for — never a list — and renders through `<PublicPage>`.
 */
function PublicRoutes() {
  return (
    <Routes>
      <Route path="*" element={<PublicPage title="Link not found" error="This link isn't valid or has expired." />} />
    </Routes>
  )
}
