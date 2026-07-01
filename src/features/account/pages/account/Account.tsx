import { Page } from '@/components'
import { useAccountStore } from '../../store'

const s = {
  root: 'flex flex-col gap-4',
  field: 'flex items-center gap-3 text-sm',
  label: 'text-zinc-400 w-24 shrink-0',
  value: 'text-zinc-700 dark:text-zinc-300',
  loading: 'text-sm text-zinc-400 italic',
  error: 'text-sm text-red-500',
}

const breadcrumbs = [{ label: 'Home', href: '/' }, { label: 'Account' }]

export function Account() {
  const { account, version, loading, error } = useAccountStore()

  return (
    <Page title="Account" breadcrumbs={breadcrumbs}>
      {loading && <p className={s.loading}>Loading…</p>}
      {error && <p className={s.error}>{error}</p>}
      {account && (
        <div className={s.root}>
          <div className={s.field}>
            <span className={s.label}>Name</span>
            <span className={s.value}>{[account.firstName, account.lastName].filter(Boolean).join(' ') || '—'}</span>
          </div>
          <div className={s.field}>
            <span className={s.label}>Email</span>
            <span className={s.value}>{account.email}</span>
          </div>
          {account.title && (
            <div className={s.field}>
              <span className={s.label}>Title</span>
              <span className={s.value}>{account.title}</span>
            </div>
          )}
          {version && (
            <div className={s.field}>
              <span className={s.label}>App version</span>
              <span className={s.value}>{version.version}</span>
            </div>
          )}
        </div>
      )}
    </Page>
  )
}
