import { Slider as SliderPrimitive } from 'radix-ui'

type Props = { value: number; min: number; max: number; step: number; label: string; onChange: (value: number) => void }

export function Slider({ value, min, max, step, label, onChange }: Props) {
  return (
    <SliderPrimitive.Root value={[value]} min={min} max={max} step={step} onValueChange={([next]) => onChange(next ?? min)} className="relative flex h-control w-full touch-none items-center select-none">
      <SliderPrimitive.Track className="relative h-1 grow rounded-sm bg-muted">
        <SliderPrimitive.Range className="absolute h-full rounded-sm bg-primary" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-label={label} className="block size-4 rounded-full border border-primary bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring/40" />
    </SliderPrimitive.Root>
  )
}
