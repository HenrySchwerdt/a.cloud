type Props = { value: number; label: string }

export function Meter({ value, label }: Props) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} className="h-1 w-full overflow-hidden rounded-sm bg-muted">
      <div className="h-full bg-primary transition-[width]" style={{ width: `${value}%` }} />
    </div>
  )
}
