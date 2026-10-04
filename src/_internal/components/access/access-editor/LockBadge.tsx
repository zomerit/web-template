import { Badge } from '@internal/ui'
import type { EditorRole } from '@internal/lib/access/types'
import { lockReason, type AccessEditorProps } from './types'

/** The "why can't I edit this" badge beside a locked role's name. */
export function LockBadge({ role, mode }: { role: EditorRole; mode: AccessEditorProps['mode'] }) {
  const reason = lockReason(role, mode)
  return reason ? <Badge color={role.key === 'admin' ? 'primary' : 'default'}>{reason}</Badge> : null
}
