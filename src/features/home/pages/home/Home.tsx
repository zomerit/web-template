import { Page } from '@/components'
import { useAccountStore } from '@/features/account'
import { Flex, Heading, Text } from '@internal/ui'

const breadcrumbs = [{ label: 'Home' }]

export function Home() {
  const account = useAccountStore((s) => s.account)
  const name = account ? [account.firstName, account.lastName].filter(Boolean).join(' ') : ''

  return (
    <Page title="Home" breadcrumbs={breadcrumbs}>
      <Flex direction="column" gap="2">
        <Heading role="title">{name ? `Welcome, ${name}!` : 'Welcome!'}</Heading>
        <Text role="body" className="text-muted-foreground">
          You're all set — start building your app from here.
        </Text>
      </Flex>
    </Page>
  )
}
