import { Empty, Page } from '@/components/common'
import { FollowUpRow } from '@/components/FollowUpRow'
import { useDb } from '@/data/store'

export function FollowUps() {
  const open = useDb().followUps.filter((f) => !f.done).sort((a, b) => a.due.localeCompare(b.due))
  return (
    <Page title="Follow-ups">
      {!open.length && <Empty>Nothing pending. Schedule one from a lead.</Empty>}
      {open.map((f) => <FollowUpRow key={f.id} f={f} />)}
    </Page>
  )
}
