/**
 * How long dev sign-in waits for an api that isn't answering yet. The Build Server starts the api
 * beside the web app, and nodemon restarts it after every change (a platform update rewrites dozens
 * of files at once), so the page often loads in the few seconds the api is down. Failing at once
 * told the user to start a server they can't reach.
 */
export const API_WAIT_MS = 30_000
const POLL_MS = 1_500

type Outcome = { kind: string; unreachable?: boolean }

type Clock = { now: () => number; sleep: (ms: number) => Promise<void> }

const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

function noAnswer(outcome: Outcome): boolean {
  return outcome.kind === 'failed' && outcome.unreachable === true
}

/** Repeats `attempt` while no api answers, for up to `API_WAIT_MS`; returns the last outcome. */
export async function untilApiAnswers<T extends Outcome>(
  attempt: () => Promise<T>,
  clock: Clock = realClock
): Promise<T> {
  const deadline = clock.now() + API_WAIT_MS
  let outcome = await attempt()
  while (noAnswer(outcome) && clock.now() < deadline) {
    await clock.sleep(POLL_MS)
    outcome = await attempt()
  }
  return outcome
}

/**
 * What to tell the person when no api answered even after waiting. In the studio's preview they
 * can't run a command, so the text points them at what they can do there; on a laptop the command
 * is the fix.
 */
export function devSignInUnreachableMessage(
  framed = typeof window !== 'undefined' && window.parent !== window
): string {
  return framed
    ? "The app's server isn't answering, so nobody can sign in yet. If it was just updated or restarted, try again in a moment. If it keeps happening, the server stopped with an error: ask the Agent to fix it."
    : "Dev sign-in couldn't reach the api. Start it with `npm -w api run dev`, then try again."
}
