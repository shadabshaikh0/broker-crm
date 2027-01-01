import { CirclePlay } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const TUTORIAL = 'https://drive.google.com/file/d/1Mo9-kiMFwEE-ckzQunO7Hq1iPSFW-6PF/view?usp=sharing'

/** Opens in a new tab, so the broker does not lose their place. */
export function VideoLink({ className }: { className?: string }) {
  return (
    <Button asChild variant="outline" className={cn('h-12 w-full text-base font-bold', className)}>
      <a href={TUTORIAL} target="_blank" rel="noreferrer">
        <CirclePlay className="size-5 text-primary" aria-hidden /> Watch how it works
      </a>
    </Button>
  )
}
