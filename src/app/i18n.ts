// App-wide translations (shared across all modules)

import { forLocale } from '@internal/lib'

const en = {
  nav: {
    home: 'Home',
  },
  userMenu: {
    logOff: 'Log off',
  },
  breadcrumb: {
    home: 'Home',
  },
  appbar: {
    searchPlaceholder: 'Search…',
    searchLabel: 'Search',
    notifications: 'Notifications',
    lightMode: 'Light mode',
    darkMode: 'Dark mode',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
  },
  sidebar: {
    expand: 'Expand sidebar',
    collapse: 'Collapse sidebar',
  },
  aside: {
    details: 'Details',
    activity: 'Activity',
    noActivity: 'No recent activity.',
    status: 'Status',
    owner: 'Owner',
    updated: 'Updated',
  },
}

const nl: typeof en = {
  nav: {
    home: 'Home',
  },
  userMenu: {
    logOff: 'Afmelden',
  },
  breadcrumb: {
    home: 'Home',
  },
  appbar: {
    searchPlaceholder: 'Zoeken…',
    searchLabel: 'Zoeken',
    notifications: 'Meldingen',
    lightMode: 'Lichte modus',
    darkMode: 'Donkere modus',
    switchToLight: 'Overschakelen naar lichte modus',
    switchToDark: 'Overschakelen naar donkere modus',
  },
  sidebar: {
    expand: 'Zijbalk uitklappen',
    collapse: 'Zijbalk inklappen',
  },
  aside: {
    details: 'Details',
    activity: 'Activiteit',
    noActivity: 'Geen recente activiteit.',
    status: 'Status',
    owner: 'Eigenaar',
    updated: 'Bijgewerkt',
  },
}

export const $t = forLocale({ en, nl })
