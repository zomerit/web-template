// Customization surface — set baseURL, add interceptors, or attach monitoring.
import { client } from '@/generated/client.gen'
import { getToken } from '@internal/lib/session-token'
import { fetchWithApiError, registerErrorInterceptors } from '@internal/lib/http-interceptors'

client.setConfig({
  baseUrl: '/api',
  auth: () => getToken(),
  fetch: fetchWithApiError,
})

registerErrorInterceptors(client)

export { ApiError } from '@internal/lib/api-error'
export type { ApiErrorCode, ApiErrorKind } from '@internal/lib/api-error'
