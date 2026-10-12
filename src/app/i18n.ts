// App-wide translations (shared across all modules)

import { forLocale } from '@internal/lib'

const en = {
  nav: {
    home: 'Home',
  },
  userMenu: {
    account: 'Account',
    logOff: 'Log off',
  },
  profile: {
    title: 'Account',
    description: 'Your name, phone number and photo.',
    firstName: 'First name',
    lastName: 'Last name',
    email: 'Email',
    emailComment: 'The address you sign in with. It cannot be changed here.',
    mobile: 'Phone',
    mobilePlaceholder: '+31 6 1234 5678',
    mobileInvalid: 'Enter a phone number, e.g. +31 6 1234 5678.',
    photo: 'Profile photo',
    addPhoto: 'Add photo',
    changePhoto: 'Change photo',
    removePhoto: 'Remove photo',
    save: 'Save',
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
    account: 'Account',
    logOff: 'Afmelden',
  },
  profile: {
    title: 'Account',
    description: 'Je naam, telefoonnummer en foto.',
    firstName: 'Voornaam',
    lastName: 'Achternaam',
    email: 'E-mail',
    emailComment: 'Het adres waarmee je inlogt. Dit kun je hier niet wijzigen.',
    mobile: 'Telefoon',
    mobilePlaceholder: '+31 6 1234 5678',
    mobileInvalid: 'Voer een telefoonnummer in, bijv. +31 6 1234 5678.',
    photo: 'Profielfoto',
    addPhoto: 'Foto toevoegen',
    changePhoto: 'Foto wijzigen',
    removePhoto: 'Foto verwijderen',
    save: 'Opslaan',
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
