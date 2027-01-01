import { Empty, Page } from '@/components/common'
import { FollowUpRow } from '@/components/FollowUpRow'
import { Grouped } from '@/components/StatusCard'
import { useDb } from '@/data/store'
import { followUpGroups, followUpStatus } from '@/domain/status'

export function FollowUps() {
  const open = useDb().followUps.filter((f) => !f.done).sort((a, b) => a.due.localeCompare(b.due))
  return (
    <Page title="Follow-ups">
      {!open.length && <Empty>Nothing pending. Schedule one from a lead.</Empty>}
      <Grouped groups={followUpGroups} items={open} groupOf={(f) => followUpStatus(f).group}>
        {(f) => <FollowUpRow key={f.id} f={f} />}
      </Grouped>
    </Page>
  )
}
