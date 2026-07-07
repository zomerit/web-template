import { $t } from '@/app/i18n'
import type { NavItem } from '@internal/components/layout'
import { Home } from '@/icons'

export const NAV_ITEMS: NavItem[] = [
  {
    icon: Home,
    label: $t.nav.home,
    href: '/',
  },
]
