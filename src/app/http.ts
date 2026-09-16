// Customization surface — set baseURL, add interceptors, or attach monitoring.
import { client } from '@/generated/client.gen'
import { STORAGE_KEY__TOKEN } from '@internal/constants'
import { fetchWithApiError, registerErrorInterceptors } from '@internal/lib/http-interceptors'

client.setConfig({
  baseUrl: '/api',
  auth: () => localStorage.getItem(STORAGE_KEY__TOKEN) ?? undefined,
  fetch: fetchWithApiError,
})

registerErrorInterceptors(client)

export { ApiError } from '@internal/lib/api-error'
export type { ApiErrorCode, ApiErrorKind } from '@internal/lib/api-error'
