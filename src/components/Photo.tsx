import { usePhoto } from '@/data/photos'
import { cn } from '@/lib/utils'

export function Photo({ id, alt, className }: { id: string; alt: string; className?: string }) {
  const url = usePhoto(id)
  return url
    ? <img src={url} alt={alt} className={cn('object-cover', className)} />
    : <span className={cn('block bg-muted', className)} />
}
