// Customization surface — set baseURL, add interceptors, or attach monitoring.
import { client } from '@/generated/client.gen'
import { STORAGE_KEY__TOKEN } from '@internal/constants'

client.setConfig({
  baseUrl: '/api',
  auth: () => localStorage.getItem(STORAGE_KEY__TOKEN) ?? undefined,
})

export { ApiError } from '@internal/lib/api-error'
export type { ApiErrorCode } from '@internal/lib/api-error'
