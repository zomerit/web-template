/**
 * RFC 0151 §4.1 — every string the kit draws, in one catalog. English is built in; an app sets
 * its language once, before the first render (in `src/app/i18n.ts`):
 *
 * ```ts
 * setKitMessages(forLocale({ en: {}, nl: kitNl, de: { select: { noResults: 'Keine Ergebnisse' } } }))
 * ```
 *
 * A key the app leaves out stays English. A label prop on a component (`emptyMessage`,
 * `submitLabel`, `labels`) still wins over the catalog. Numbered and plural strings are
 * functions, so each language decides its own word order.
 *
 * Components read `kitMessages()` at render, never at import, so a `setKitMessages` call in
 * `i18n.ts` reaches components that were imported before it ran.
 */

export type KitMessages = {
  common: {
    cancel: string
    close: string
    clear: string
    loading: string
    stillLoading: string
    retry: string
    back: string
    next: string
    previous: string
    done: string
    ok: string
    dismiss: string
    today: string
    noResults: string
    searching: string
    /** A search box's placeholder. */
    search: string
    /** A picker's placeholder. */
    choose: string
    saving: string
    copied: string
    copyToClipboard: string
    failed: string
    /** `name` of the thing removed, for a screen reader. */
    remove: (name: string) => string
  }
  layout: {
    skipToContent: string
    detailPanel: string
    pinPanel: string
    unpinPanel: string
    closePanel: string
    expandSidebar: string
    showSidebar: string
    hideSidebar: string
    openNavigation: string
    navigation: string
    expandNavigation: string
    collapseNavigation: string
    primaryNavigation: string
    primaryNavigationCompact: string
    sectionNavigation: string
    sections: string
    moreActions: string
    breadcrumb: string
    updatingTitle: string
    updatingMessage: string
    reconnectingTitle: string
    reconnectingMessage: string
    /** `when` is already worded ("12 seconds ago"). */
    lastAttempt: (when: string) => string
    notFoundTitle: string
    notFoundHeading: string
    notFoundMessage: string
    pageLoadFailed: string
    publicLinkFailed: string
    somethingWentWrong: string
    unexpectedError: string
    account: string
    theme: string
    highContrast: string
    restart: string
    print: string
    version: string
    showLess: string
    showMoreNotifications: (count: number) => string
    moreNotifications: (count: number) => string
  }
  tour: {
    stepCount: (step: number, count: number) => string
    stepAnnouncement: (step: number, count: number, title: string, body: string) => string
    sound: string
    stepSkipped: string
    targetNotFound: (anchor: string) => string
    notNow: string
    start: string
    skipTour: string
    startAgain: string
  }
  feedback: {
    offlineTitle: string
    offlineMessage: string
    portraitTitle: string
    portraitMessage: string
    rehearsal: string
    closeNotification: string
    hideDetails: string
    showDetails: string
    newVersionTitle: string
    newVersionMessage: string
    reload: string
  }
  dialog: {
    /** Around the name a person types to confirm a delete: "Type <name> to confirm". */
    typeToConfirmBefore: string
    typeToConfirmAfter: string
    deleting: string
    delete: string
  }
  select: {
    noResults: string
    searchPlaceholder: string
    searching: string
  }
  dataTable: {
    noResults: string
    loading: string
    dragToReorder: string
    selectRow: string
    selectAll: string
    selectAllOnPage: string
    pageSelected: (onPage: number, total: number) => string
    pagination: string
    previousPage: string
    nextPage: string
    page: (page: number) => string
    tableSettings: string
    tableSettingsHint: string
    rowsPerPage: string
    columns: string
    columnsHint: string
    dragColumn: string
    overflow: string
    wrap: string
    ellipsis: string
    min: string
    max: string
    from: string
    to: string
    clearFilter: (label: string) => string
    previousWeek: string
    nextWeek: string
  }
  date: {
    previousMonth: string
    nextMonth: string
    previousYear: string
    nextYear: string
    goToToday: string
    chooseMonthAndYear: string
    chooseDate: string
    clearDate: string
    selectTime: string
  }
  calendar: {
    previous: string
    next: string
    allDay: string
    nothingScheduled: string
    more: (count: number) => string
    /** An event as a screen reader hears it; `when` is "Monday 09:00", `until` "10:00". */
    eventLabel: (title: string, when: string, until: string) => string
    eventKeys: string
  }
  board: {
    move: (item: string) => string
    moveTo: string
    overLimit: (count: number, limit: number) => string
  }
  chart: {
    showAsTable: string
    showAsChart: string
    noData: string
    series: (title: string) => string
    slices: (title: string) => string
    readPoints: string
  }
  input: {
    hideValue: string
    showValue: string
    increment: string
    decrement: string
    chooseColor: string
    selectedColor: (color: string) => string
  }
  form: {
    saving: string
    choose: string
    submit: string
    required: (label: string) => string
    hexColor: string
    invalidEmail: string
    invalidTel: string
    invalidUrl: string
    yes: string
    no: string
    chooseTime: string
    chooseFile: string
    chooseFiles: string
    uploading: (filename: string) => string
    checking: string
    addRow: string
    removeRow: (row: number) => string
    moveRow: (row: number) => string
    moveUp: string
    moveDown: string
    moveToTop: string
    moveToBottom: string
    dragRow: string
    row: (row: number) => string
    tooFewRows: (min: number) => string
    tooManyRows: (max: number) => string
  }
  richText: {
    uploading: (filename: string) => string
    turnInto: string
    table: string
  }
  commandPalette: {
    title: string
    search: string
  }
  access: {
    fewerOptions: string
    moreOptions: string
    staysAtLevel: (reason: string) => string
    tabs: string
    roles: string
    people: string
    noAreas: string
    checkAccess: string
    person: string
    action: string
    resource: string
    resourceExample: string
    check: string
    allowed: string
    notAllowed: string
    rule: (effect: 'allow' | 'deny', action: string, resource: string, via?: string) => string
    allowedBy: (rule: string) => string
    deniedBy: (rule: string) => string
    checkFailed: string
    canDoEverything: string
    everyoneWhoSignsIn: string
    noPeople: string
    noExceptions: string
    allow: string
    deny: string
    onResource: (action: string, resource: string) => string
    removeException: (person: string) => string
    allowOrDenyFor: (person: string) => string
    actionFor: (person: string) => string
    resourceFor: (person: string) => string
    resourcePlaceholder: string
    addException: string
    permissionsOf: (label: string) => string
    noSpecific: (resource: string) => string
    removeRule: (rule: string) => string
    allowOrDeny: string
    recordIdOf: (resource: string) => string
    recordId: string
    add: string
    noRoles: string
    role: string
    gridHint: string
    roleAccess: (role: string) => string
    specific: (resource: string) => string
    peopleCount: (count: number) => string
    deleteRole: (role: string) => string
    roleNameOf: (role: string) => string
    includes: string
    roleIncludes: (role: string) => string
    nothingElse: string
    addARole: string
    newRoleName: string
    newRolePlaceholder: string
    startFrom: string
    addRole: string
    presetViewer: string
    presetEditor: string
    presetAdmin: string
    presetBlank: string
    cellNone: string
    cellAllow: string
    cellDeny: string
    cellImplied: string
    lockAdmin: string
    lockDeclared: string
  }
  people: {
    inviteTitle: string
    inviteOnlyHint: string
    inviteHint: string
    name: string
    /** Not shown any more: the dialog asks for two names (RFC 0156). Kept so an app's own translation of it still compiles. */
    nameOptional: string
    firstName: string
    firstNameOptional: string
    lastName: string
    lastNameOptional: string
    email: string
    role: string
    sendInvitation: string
    inviteFailed: string
    searchPeople: string
    searchPlaceholder: string
    anyRole: string
    status: string
    anyStatus: string
    invitePeople: string
    noMatch: string
    noOneInviteOnly: string
    noOneYet: string
    roles: string
    lastSignedIn: string
    joined: string
    loadMore: string
    countPeople: (count: number) => string
    countInvited: (count: number) => string
    countSuspended: (count: number) => string
    loadRolesFailed: string
    loadPeopleFailed: string
    loadMoreFailed: string
    loadPersonFailed: string
    writeFailed: string
    person: string
    rolesUpdated: string
    nowHasRoles: (person: string, roles: string[]) => string
    active: string
    invited: string
    expired: string
    suspended: string
    madeInApp: (role: string) => string
    everyoneIsUser: string
    undo: string
    history: string
    nothingYet: string
    inSapilon: string
    invitation: string
    account: string
    resendTitle: string
    resendBody: (email: string) => string
    resendLabel: string
    resendButton: string
    revokeTitle: string
    revokeBody: (email: string) => string
    revokeLabel: string
    revokeButton: string
    suspendTitle: (person: string) => string
    suspendBody: string
    suspend: string
    restoreTitle: (person: string) => string
    restoreBody: string
    restore: string
    deleteTitle: (person: string) => string
    deleteBody: (email: string) => string
    delete: string
    deleted: string
    deletedMessage: (person: string) => string
  }
  devSignIn: {
    title: string
    intro: string
    you: string
    lastUsed: string
    signingIn: string
    continueAsYou: string
    testUsers: string
    filterTestUsers: string
    loadFailed: (detail: string) => string
    noTestUsers: string
    noMatch: (filter: string) => string
    newTestUser: string
    email: string
    firstName: string
    lastName: string
    role: string
    defaultRole: string
    createAndSignIn: string
    signedInAs: (user: string) => string
    switchUser: string
    signOut: string
    signInFailed: (email: string, detail: string) => string
  }
  connect: {
    consentTitle: (client: string, app: string) => string
    asPerson: (email: string) => string
    clientFrom: (host: string) => string
    registeredClient: string
    sendsBackTo: (host: string) => string
    localApp: string
    localWarning: string
    providerNote: (client: string) => string
    disconnectNote: string
    allow: string
    allowing: string
    atLeastOne: string
    framed: string
    openInTab: string
    answered: string
    expired: string
    loadFailed: (detail: string) => string
    title: string
    intro: (app: string) => string
    address: string
    copy: string
    copied: string
    howToAdd: string
    howToTitle: string
    otherClient: string
    empty: string
    connectedOn: (date: string) => string
    usedAgo: (when: string) => string
    neverUsed: string
    personalToken: string
    expiresOn: (date: string) => string
    disconnect: string
    revoke: string
    endTitle: (name: string) => string
    endMessage: string
    newToken: string
    tokenName: string
    tokenNamePlaceholder: string
    tokenScopes: string
    tokenExpiry: string
    days: (n: number) => string
    createToken: string
    tokenCreated: string
    tokenShownOnce: string
    listFailed: (detail: string) => string
    howTo: {
      claude: (url: string) => string
      chatgpt: (url: string) => string
      claudeCode: (url: string) => string
      cursor: (url: string) => string
      vscode: (url: string) => string
      other: (url: string) => string
    }
  }
}

/** Every key optional, at any depth — what an app passes to `setKitMessages`. */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends (...args: never[]) => unknown ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K]
}

export const kitEn: KitMessages = {
  common: {
    cancel: 'Cancel',
    close: 'Close',
    clear: 'Clear',
    loading: 'Loading…',
    stillLoading: 'Still loading…',
    retry: 'Try again',
    back: 'Back',
    next: 'Next',
    previous: 'Previous',
    done: 'Done',
    ok: 'OK',
    dismiss: 'Dismiss',
    today: 'Today',
    noResults: 'No results',
    searching: 'Searching…',
    search: 'Search…',
    choose: 'Select…',
    saving: 'Saving…',
    copied: 'Copied',
    copyToClipboard: 'Copy to clipboard',
    failed: 'Failed',
    remove: (name) => `Remove ${name}`,
  },
  layout: {
    skipToContent: 'Skip to main content',
    detailPanel: 'Detail panel',
    pinPanel: 'Pin panel',
    unpinPanel: 'Unpin panel',
    closePanel: 'Close panel',
    expandSidebar: 'Expand sidebar',
    showSidebar: 'Show sidebar',
    hideSidebar: 'Hide sidebar',
    openNavigation: 'Open navigation',
    navigation: 'Navigation',
    expandNavigation: 'Expand navigation',
    collapseNavigation: 'Collapse navigation',
    primaryNavigation: 'Primary',
    primaryNavigationCompact: 'Primary (compact)',
    sectionNavigation: 'Section',
    sections: 'Sections',
    moreActions: 'More actions',
    breadcrumb: 'Breadcrumb',
    updatingTitle: 'Updating…',
    updatingMessage: "A new version is being installed. This takes about a minute. Anything you've typed is kept.",
    reconnectingTitle: 'Reconnecting…',
    reconnectingMessage: "This is usually a server restart and takes under a minute. Anything you've typed is kept.",
    lastAttempt: (when) => `Last attempt ${when}.`,
    notFoundTitle: 'Page not found',
    notFoundHeading: "This page doesn't exist",
    notFoundMessage: 'The address may be mistyped, or the page has moved.',
    pageLoadFailed: "Couldn't load this page",
    publicLinkFailed: "This link can't be opened",
    somethingWentWrong: 'Something went wrong',
    unexpectedError: 'This page hit an unexpected error.',
    account: 'Account',
    theme: 'Theme',
    highContrast: 'High contrast',
    restart: 'Restart',
    print: 'Print',
    version: 'Version:',
    showLess: 'Show less',
    showMoreNotifications: (count) => `Show ${count} more notification${count === 1 ? '' : 's'}`,
    moreNotifications: (count) => `${count} more`,
  },
  tour: {
    stepCount: (step, count) => `${step} of ${count}`,
    stepAnnouncement: (step, count, title, body) => `Step ${step} of ${count}. ${title}. ${body}`,
    sound: 'Sound',
    stepSkipped: 'Step skipped',
    targetNotFound: (anchor) => `Target not found: ${anchor}`,
    notNow: 'Not now',
    start: 'Start',
    skipTour: 'Skip tour',
    startAgain: 'Start again',
  },
  feedback: {
    offlineTitle: 'No internet connection',
    offlineMessage: 'Check your network and try again.',
    portraitTitle: 'Turn your phone upright',
    portraitMessage: 'This app is built for portrait. Rotate your phone to carry on — nothing is lost.',
    rehearsal: 'Rehearsal',
    closeNotification: 'Close notification',
    hideDetails: 'Hide details',
    showDetails: 'Show details',
    newVersionTitle: 'New version available',
    newVersionMessage: 'Reload to get the latest version of this app.',
    reload: 'Reload',
  },
  dialog: {
    typeToConfirmBefore: 'Type',
    typeToConfirmAfter: 'to confirm',
    deleting: 'Deleting…',
    delete: 'Delete',
  },
  select: {
    noResults: 'No results',
    searchPlaceholder: 'Search…',
    searching: 'Searching…',
  },
  dataTable: {
    noResults: 'No results',
    loading: 'Loading…',
    dragToReorder: 'Drag to reorder',
    selectRow: 'Select row',
    selectAll: 'Select all rows',
    selectAllOnPage: 'Select all rows on this page',
    pageSelected: (onPage, total) => `All ${onPage} rows on this page are selected. ${total} rows match.`,
    pagination: 'Pagination',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    page: (page) => `Page ${page}`,
    tableSettings: 'Table configuration',
    tableSettingsHint: 'Choose visible columns, column order, and pagination density.',
    rowsPerPage: 'Rows per page',
    columns: 'Columns',
    columnsHint: 'Drag to reorder columns.',
    dragColumn: 'Drag to reorder column',
    overflow: 'Overflow',
    wrap: 'Wrap',
    ellipsis: 'Ellipsis',
    min: 'Min',
    max: 'Max',
    from: 'From',
    to: 'To',
    clearFilter: (label) => `Clear ${label}`,
    previousWeek: 'Previous week',
    nextWeek: 'Next week',
  },
  date: {
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    previousYear: 'Previous year',
    nextYear: 'Next year',
    goToToday: 'Go to today',
    chooseMonthAndYear: 'Choose month and year',
    chooseDate: 'Choose date',
    clearDate: 'Clear date',
    selectTime: 'Select time',
  },
  calendar: {
    previous: 'Previous',
    next: 'Next',
    allDay: 'All day',
    nothingScheduled: 'Nothing scheduled.',
    more: (count) => `+${count} more`,
    eventLabel: (title, when, until) => `${title}, ${when} to ${until}`,
    eventKeys: 'Alt and the arrow keys move it; Alt, Shift and up or down change its length.',
  },
  board: {
    move: (item) => `Move ${item}`,
    moveTo: 'Move to…',
    overLimit: (count, limit) => `${count} of ${limit}, over the limit`,
  },
  chart: {
    showAsTable: 'Show as table',
    showAsChart: 'Show as chart',
    noData: 'No data yet.',
    series: (title) => `${title} — series`,
    slices: (title) => `${title} — slices`,
    readPoints: 'Use the arrow keys to read each point.',
  },
  input: {
    hideValue: 'Hide value',
    showValue: 'Show value',
    increment: 'Increment',
    decrement: 'Decrement',
    chooseColor: 'Choose color',
    selectedColor: (color) => `Selected color ${color}`,
  },
  form: {
    saving: 'Saving…',
    choose: 'Select…',
    submit: 'Save changes',
    required: (label) => `${label} is required`,
    hexColor: 'Use a 6-digit hex color, e.g. #3b82f6',
    invalidEmail: 'Enter an email address, e.g. name@example.com',
    invalidTel: 'Enter a phone number: digits, spaces, ( ) and -, optionally starting with +',
    invalidUrl: 'Enter a web address starting with https://',
    yes: 'Yes',
    no: 'No',
    chooseTime: 'Choose a time',
    chooseFile: 'Choose a file',
    chooseFiles: 'Choose files',
    uploading: (filename) => `Uploading ${filename}…`,
    checking: 'Checking…',
    addRow: 'Add',
    removeRow: (row) => `Remove row ${row}`,
    moveRow: (row) => `Move row ${row}`,
    moveUp: 'Move up',
    moveDown: 'Move down',
    moveToTop: 'Move to top',
    moveToBottom: 'Move to bottom',
    dragRow: 'Drag to reorder',
    row: (row) => `Row ${row}`,
    tooFewRows: (min) => `Add at least ${min}`,
    tooManyRows: (max) => `No more than ${max}`,
  },
  richText: {
    uploading: (filename) => `Uploading ${filename}…`,
    turnInto: 'Turn into',
    table: 'Table',
  },
  commandPalette: {
    title: 'Command palette',
    search: 'Search commands',
  },
  access: {
    fewerOptions: 'Fewer options',
    moreOptions: 'More options',
    staysAtLevel: (reason) => `Stays at this level: ${reason}.`,
    tabs: 'Access',
    roles: 'Roles',
    people: 'People',
    noAreas: "Your app hasn't declared any areas yet — ask the agent.",
    checkAccess: 'Check access',
    person: 'Person',
    action: 'Action',
    resource: 'Resource',
    resourceExample: 'e.g. invoice/42',
    check: 'Check',
    allowed: 'Allowed.',
    notAllowed: 'Not allowed — nothing allows it.',
    rule: (effect, action, resource, via) =>
      `${effect === 'deny' ? 'Deny' : 'Allow'} ${action} on ${resource}${via ? ` (from "${via}")` : ''}`,
    allowedBy: (rule) => `Allowed by: ${rule}.`,
    deniedBy: (rule) => `Not allowed — denied by: ${rule}.`,
    checkFailed: 'Could not check.',
    canDoEverything: 'Can do everything.',
    everyoneWhoSignsIn: 'Everyone who signs in. What can they do?',
    noPeople: 'No people to show. Exceptions for one person appear here once the app lists its people.',
    noExceptions: 'No exceptions — their roles decide.',
    allow: 'Allow',
    deny: 'Deny',
    onResource: (action, resource) => `${action} on ${resource}`,
    removeException: (person) => `Remove exception for ${person}`,
    allowOrDenyFor: (person) => `Allow or deny for ${person}`,
    actionFor: (person) => `Action for ${person}`,
    resourceFor: (person) => `Resource for ${person}`,
    resourcePlaceholder: 'Resource, e.g. invoice or invoice/42',
    addException: 'Add exception',
    permissionsOf: (label) => `${label} permissions`,
    noSpecific: (resource) => `No specific ${resource.toLowerCase()} yet.`,
    removeRule: (rule) => `Remove ${rule}`,
    allowOrDeny: 'Allow or deny',
    recordIdOf: (resource) => `${resource} id`,
    recordId: 'Record id',
    add: 'Add',
    noRoles: 'There are no roles to edit yet.',
    role: 'Role',
    gridHint: 'Click a box to allow, again to deny, again to clear. A deny always wins over an allow.',
    roleAccess: (role) => `${role} access`,
    specific: (resource) => `Specific ${resource.toLowerCase()}`,
    peopleCount: (count) => `${count} ${count === 1 ? 'person' : 'people'}`,
    deleteRole: (role) => `Delete ${role}`,
    roleNameOf: (role) => `${role} name`,
    includes: 'Includes',
    roleIncludes: (role) => `${role} includes`,
    nothingElse: 'Nothing else',
    addARole: 'Add a role',
    newRoleName: 'New role name',
    newRolePlaceholder: 'Name, e.g. Finance',
    startFrom: 'Start from',
    addRole: 'Add role',
    presetViewer: 'Viewer — can view everything',
    presetEditor: 'Editor — can edit everything',
    presetAdmin: 'Admin — can do everything',
    presetBlank: 'Blank — starts with nothing',
    cellNone: 'not granted',
    cellAllow: 'allowed',
    cellDeny: 'denied',
    cellImplied: ' (follows from another setting)',
    lockAdmin: 'Admin can do everything',
    lockDeclared: "Set by the app's builder",
  },
  people: {
    inviteTitle: 'Invite people',
    inviteOnlyHint: 'This app is invite-only, so an invitation is the only way in.',
    inviteHint: 'They join in the role you choose, which signing up on their own can’t do.',
    name: 'Name',
    nameOptional: 'Name (optional)',
    firstName: 'First name',
    firstNameOptional: 'First name (optional)',
    lastName: 'Last name',
    lastNameOptional: 'Last name (optional)',
    email: 'Email',
    role: 'Role',
    sendInvitation: 'Send invitation',
    inviteFailed: 'Could not send the invitation.',
    searchPeople: 'Search people',
    searchPlaceholder: 'Search name or email',
    anyRole: 'Any role',
    status: 'Status',
    anyStatus: 'Any status',
    invitePeople: 'Invite people',
    noMatch: 'No one matches.',
    noOneInviteOnly: 'No one is in the app yet. Invite the first person.',
    noOneYet: 'No one has signed up yet.',
    roles: 'Roles',
    lastSignedIn: 'Last signed in',
    joined: 'Joined',
    loadMore: 'Load more',
    countPeople: (count) => `${count} ${count === 1 ? 'person' : 'people'}`,
    countInvited: (count) => `${count} invited`,
    countSuspended: (count) => `${count} suspended`,
    loadRolesFailed: 'Could not load the roles.',
    loadPeopleFailed: 'Could not load the people.',
    loadMoreFailed: 'Could not load more people.',
    loadPersonFailed: 'Could not load this person.',
    writeFailed: 'That did not work.',
    person: 'Person',
    rolesUpdated: 'Roles updated',
    nowHasRoles: (person, roles) => `${person} now has ${roles.length ? roles.join(', ') : 'no extra roles'}.`,
    active: 'Active',
    invited: 'Invited',
    expired: 'Invitation expired',
    suspended: 'Suspended',
    madeInApp: (role) => `${role} — made in the app`,
    everyoneIsUser: 'Everyone is also a User.',
    undo: 'Undo',
    history: 'History',
    nothingYet: 'Nothing yet.',
    inSapilon: ' (in Zomerit)',
    invitation: 'Invitation',
    account: 'Account',
    resendTitle: 'Send invitation again?',
    resendBody: (email) => `${email} gets the email again, and their seven days start over.`,
    resendLabel: 'Send again',
    resendButton: 'Send invitation again',
    revokeTitle: 'Revoke invitation?',
    revokeBody: (email) => `${email} won’t be able to join with it. You can invite them again later.`,
    revokeLabel: 'Revoke',
    revokeButton: 'Revoke invitation',
    suspendTitle: (person) => `Suspend ${person}?`,
    suspendBody:
      'They can’t sign in any more and lose access within 30 seconds. Their roles and everything they did are kept, and you can restore them later.',
    suspend: 'Suspend',
    restoreTitle: (person) => `Restore ${person}?`,
    restoreBody: 'They can sign in again with the roles they had.',
    restore: 'Restore',
    deleteTitle: (person) => `Delete ${person}?`,
    deleteBody: (email) =>
      `Their account, roles and sign-in are removed, and ${email} can’t sign in again unless invited. This can’t be undone — suspend instead to keep everything.`,
    delete: 'Delete',
    deleted: 'Deleted',
    deletedMessage: (person) => `${person} is no longer in the app.`,
  },
  devSignIn: {
    title: 'Sign in to the Build Server preview',
    intro: 'Choose a test user. This screen replaces the real sign-in until the app is published.',
    you: 'You',
    lastUsed: 'Last used',
    signingIn: 'Signing in…',
    continueAsYou: 'Continue as you',
    testUsers: 'Test users',
    filterTestUsers: 'Filter test users',
    loadFailed: (detail) => `Couldn't load test users (${detail}). You can still add one below.`,
    noTestUsers: 'No test users yet. Add one below.',
    noMatch: (filter) => `No test user matches “${filter}”.`,
    newTestUser: 'New test user',
    email: 'Email',
    firstName: 'First name',
    lastName: 'Last name',
    role: 'Role',
    defaultRole: 'Default role',
    createAndSignIn: 'Create and sign in',
    signedInAs: (user) => `Signed in as ${user} (test user)`,
    switchUser: 'Switch user',
    signOut: 'Sign out',
    signInFailed: (email, detail) => `Couldn't sign in as ${email} — ${detail}`,
  },
  connect: {
    consentTitle: (client, app) => `${client} wants to use your ${app}`,
    asPerson: (email) => `as ${email}`,
    clientFrom: (host) => `client published at ${host}`,
    registeredClient: 'registered itself with this app',
    sendsBackTo: (host) => `sends you back to ${host}`,
    localApp: 'an app on this computer',
    localWarning:
      'This connects an app running on this computer. Allow it only if you just started connecting it yourself.',
    providerNote: (client) => `What ${client} reads goes to ${client}'s provider, under your account there.`,
    disconnectNote: 'You can disconnect it at any time in Connected apps.',
    allow: 'Allow',
    allowing: 'Allowing…',
    atLeastOne: 'Allow at least one thing, or cancel.',
    framed: 'For your safety, allow connections only in a tab of their own.',
    openInTab: 'Open in a new tab',
    answered: 'This request was already answered. You can close this page.',
    expired: 'This request has expired. Start connecting again from your AI app.',
    loadFailed: (detail) => `Couldn't load this request (${detail}).`,
    title: 'Connected apps',
    intro: (app) => `Use ${app} from the AI assistant you already have.`,
    address: 'Address',
    copy: 'Copy',
    copied: 'Copied',
    howToAdd: 'How to add it',
    howToTitle: 'Add this address to your AI app',
    otherClient: 'Other',
    empty: 'No connected apps yet.',
    connectedOn: (date) => `connected ${date}`,
    usedAgo: (when) => `used ${when}`,
    neverUsed: 'not used yet',
    personalToken: 'personal token',
    expiresOn: (date) => `expires ${date}`,
    disconnect: 'Disconnect',
    revoke: 'Revoke',
    endTitle: (name) => `End ${name}'s access?`,
    endMessage: 'It stops working at once. You can connect it again later.',
    newToken: 'New personal token',
    tokenName: 'Name',
    tokenNamePlaceholder: 'For example: laptop',
    tokenScopes: 'It may',
    tokenExpiry: 'Expires after',
    days: (n) => `${n} days`,
    createToken: 'Create token',
    tokenCreated: 'Your new token',
    tokenShownOnce: "Copy it now: it won't be shown again. Send it as a Bearer token from apps that can't sign in.",
    listFailed: (detail) => `Couldn't load connected apps (${detail}).`,
    howTo: {
      claude: (url) =>
        `In Claude, add a custom connector and paste ${url} as its URL. Claude opens this app to sign in and allow.`,
      chatgpt: (url) =>
        `In ChatGPT, add a connector (an app) with ${url} as its MCP server URL, then sign in and allow.`,
      claudeCode: (url) => `Run claude mcp add --transport http <name> ${url}, then /mcp to sign in.`,
      cursor: (url) => `In Cursor's MCP settings, add a server whose url is ${url}. Cursor opens this app to sign in.`,
      vscode: (url) => `In VS Code, run "MCP: Add Server", choose HTTP and paste ${url}.`,
      other: (url) =>
        `Any AI app that supports remote MCP servers can add ${url}. One that can't sign in can send a personal token as a Bearer header.`,
    },
  },
}

let current: KitMessages = kitEn

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function merge<T>(base: T, patch: unknown): T {
  if (!isPlainObject(patch) || !isPlainObject(base)) return base
  const out: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || !(key in base)) continue
    const own = (base as Record<string, unknown>)[key]
    out[key] = isPlainObject(own) ? merge(own, value) : value
  }
  return out as T
}

/**
 * Set the kit's words for this app. Call once, before the first render. Each call starts from
 * English, so calling it again replaces the last set rather than adding to it. Keys the kit does
 * not know are ignored.
 */
export function setKitMessages(messages: DeepPartial<KitMessages>): void {
  current = merge(kitEn, messages)
}

/** The kit's words as set — read it at render. */
export function kitMessages(): KitMessages {
  return current
}
