import { connectApi, kitMessages, type ConnectTransport, type ConsentRequest } from '@internal/lib'
import { Button, Callout, Checkbox, Flex, Text } from '@internal/ui'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PublicPage } from '../../layout/PublicPage'

export type ConnectConsentPageProps = {
  /** The waiting authorization; read from the route's `:requestId` when not given. */
  requestId?: string
  /** Test seam: the api the page calls. */
  transport?: ConnectTransport
  /** Leaves the page for the client's redirect URI; `location.assign` by default. */
  navigate?: (url: string) => void
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** A page shown inside a frame can be clickjacked: it must not offer Allow there (RFC 0153 §8.1). */
function isFramed(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

/**
 * RFC 0153 §8.1 — "Claude wants to use your Otopic". Mount it at `/connect/:requestId` in the app's
 * signed-in routes, outside `Layout`. Allow and Cancel call the api with the page's own session, then
 * follow the redirect the api answers with.
 */
export function ConnectConsentPage({ requestId, transport = connectApi, navigate }: ConnectConsentPageProps) {
  const params = useParams<{ requestId: string }>()
  const id = requestId ?? params.requestId ?? ''
  const m = kitMessages().connect
  const [request, setRequest] = useState<ConsentRequest | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [framed] = useState(isFramed)

  // State is set only after the answer arrives, never synchronously in the effect.
  const load = () =>
    transport.request(id).then(
      (found) => {
        setLoadError(null)
        setRequest(found)
        setChosen(found.scopes.map((s) => s.name))
      },
      (error: unknown) => setLoadError(m.loadFailed(errorText(error)))
    )

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per request
  }, [id])

  const leave = (url: string) => (navigate ? navigate(url) : window.location.assign(url))

  const answer = async (allow: boolean) => {
    if (allow && chosen.length === 0) {
      setActionError(m.atLeastOne)
      return
    }
    setBusy(true)
    setActionError(null)
    try {
      const { redirectUrl } = allow ? await transport.approve(id, chosen) : await transport.deny(id)
      leave(redirectUrl)
    } catch (error) {
      setActionError(errorText(error))
      setBusy(false)
    }
  }

  const toggle = (name: string, on: boolean) =>
    setChosen((current) => (on ? [...new Set([...current, name])] : current.filter((s) => s !== name)))

  if (!request) {
    return (
      <PublicPage title={m.title} error={loadError} onRetry={load}>
        <Text role="body" color="muted">
          {kitMessages().common.loading}
        </Text>
      </PublicPage>
    )
  }

  const client = request.client.name
  const closed = request.decided ? m.answered : request.expired ? m.expired : null
  const whereFrom = request.client.documentHost ? m.clientFrom(request.client.documentHost) : m.registeredClient
  const whereBack = m.sendsBackTo(request.redirect.local ? m.localApp : request.redirect.host)

  return (
    <PublicPage title={m.consentTitle(client, request.appTitle)} brand={request.appTitle}>
      <Flex direction="column" gap="4" data-component="ConnectConsentPage">
        <Text role="caption" color="muted" data-part="client">
          {[whereFrom, whereBack].join(' · ')}
        </Text>
        {closed ? (
          <Callout type="info">{closed}</Callout>
        ) : (
          <>
            {request.redirect.local && <Callout type="warning">{m.localWarning}</Callout>}
            <Flex direction="column" gap="2" data-part="scopes">
              {request.scopes.map((scope) => (
                <Checkbox
                  key={scope.name}
                  label={scope.label}
                  checked={chosen.includes(scope.name)}
                  onCheckedChange={(on) => toggle(scope.name, on === true)}
                  disabled={busy}
                />
              ))}
            </Flex>
            {request.consentNote && (
              <Text role="body" data-part="note">
                {request.consentNote}
              </Text>
            )}
            <Text role="caption" color="muted">
              {m.providerNote(client)} {m.disconnectNote}
            </Text>
            {actionError && <Callout type="error">{actionError}</Callout>}
            {framed ? (
              <Callout
                type="warning"
                actions={[
                  { label: m.openInTab, handler: () => window.open(window.location.href, '_blank', 'noopener') },
                ]}
              >
                {m.framed}
              </Callout>
            ) : (
              <Flex justify="end" gap="2" data-part="actions">
                <Button variant="outline" onClick={() => answer(false)} disabled={busy}>
                  {kitMessages().common.cancel}
                </Button>
                <Button onClick={() => answer(true)} disabled={busy}>
                  {busy ? m.allowing : m.allow}
                </Button>
              </Flex>
            )}
          </>
        )}
      </Flex>
    </PublicPage>
  )
}
