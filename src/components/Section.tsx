import type { ReactNode } from 'react'
import { Row } from '@/components/common'

export function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <Row className="gap-3">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      </div>
      {children}
    </Row>
  )
}
