import { kitMessages } from '@internal/lib'
import { Dialog, DialogContent, DialogHeader, DialogTitle, Panel, PanelSet, Text } from '@internal/ui'

type Props = { open: boolean; onOpenChange(open: boolean): void; mcpUrl: string }

/** RFC 0153 §8.2 — how to add the address, per client, with the address filled in. */
export function HowToDialog({ open, onOpenChange, mcpUrl }: Props) {
  const steps = kitMessages().connect.howTo
  const clients = [
    { id: 'claude', title: 'Claude', text: steps.claude(mcpUrl) },
    { id: 'chatgpt', title: 'ChatGPT', text: steps.chatgpt(mcpUrl) },
    { id: 'claude-code', title: 'Claude Code', text: steps.claudeCode(mcpUrl) },
    { id: 'cursor', title: 'Cursor', text: steps.cursor(mcpUrl) },
    { id: 'vscode', title: 'VS Code', text: steps.vscode(mcpUrl) },
    { id: 'other', title: kitMessages().connect.otherClient, text: steps.other(mcpUrl) },
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{kitMessages().connect.howToTitle}</DialogTitle>
        </DialogHeader>
        <PanelSet view="tabs" aria-label={kitMessages().connect.howToTitle}>
          {clients.map((client) => (
            <Panel key={client.id} id={client.id} title={client.title}>
              <Text role="body">{client.text}</Text>
            </Panel>
          ))}
        </PanelSet>
      </DialogContent>
    </Dialog>
  )
}
