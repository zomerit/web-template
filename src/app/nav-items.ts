import { $t } from '@/app/i18n'
import type { NavItem } from '@internal/components/layout'
import { Person } from '@/icons'

export const NAV_ITEMS: NavItem[] = [
  {
    icon: Person,
    label: $t.nav.account,
    href: '/account',
  },
]
