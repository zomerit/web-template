import { type ComponentType, lazy, Suspense } from 'react'
import { PageSkeleton } from '../components/layout/PageSkeleton'
import { clearChunkReloadFlag, reloadOnceForChunkError } from './chunk-reload'

/**
 * RFC 0151 §4.7 — a routed page loaded on demand, so each feature a project adds stays out of
 * the first download:
 *
 * ```tsx
 * const InvoicesPage = lazyPage(() => import('@/features/invoices'), 'InvoicesPage')
 * <Route path="/invoices" element={<InvoicesPage />} />
 * ```
 *
 * While the chunk loads it shows `PageSkeleton`. A chunk that fails to load reloads the page once
 * (see `chunk-reload.ts`).
 */

/**
 * `React.lazy` for a named export, with `PageSkeleton` while it loads and one reload on a stale
 * chunk. Declare it at module level, never inside a component.
 */
export function lazyPage<M extends Record<string, unknown>, K extends keyof M & string>(
  load: () => Promise<M>,
  exportName: K
): ComponentType<M[K] extends ComponentType<infer P> ? P : never> {
  type Props = M[K] extends ComponentType<infer P> ? P : never
  const Lazy = lazy(async () => {
    try {
      const module = await load()
      clearChunkReloadFlag()
      const page = module[exportName]
      if (!page) throw new Error(`lazyPage: the module has no export named "${exportName}"`)
      return { default: page as ComponentType<Props> }
    } catch (error) {
      // Reloading: hold the skeleton until the page goes away instead of flashing an error.
      if (reloadOnceForChunkError(error)) return new Promise<never>(() => {})
      throw error
    }
  })
  function LazyPage(props: Props) {
    return (
      <Suspense fallback={<PageSkeleton />}>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- Props is inferred from the export */}
        <Lazy {...(props as any)} />
      </Suspense>
    )
  }
  LazyPage.displayName = `lazyPage(${exportName})`
  return LazyPage
}
