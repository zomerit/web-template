const TITLE_PREFIX = 'Rehearsal · '

/** True when this build was published to a Rehearsal Server (the publish sets `VITE_SERVER`). */
export function isRehearsalBuild(): boolean {
  return (import.meta.env as Record<string, string | undefined>).VITE_SERVER === 'rehearsal'
}

/** `title` with the Rehearsal prefix, once. */
export function rehearsalTitle(title: string): string {
  return title.startsWith(TITLE_PREFIX) ? title : `${TITLE_PREFIX}${title}`
}
