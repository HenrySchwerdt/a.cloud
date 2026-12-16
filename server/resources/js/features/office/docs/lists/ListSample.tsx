import { sampleMarker, type ListPreset } from './presets'

export function ListSample({ preset }: { preset: ListPreset }) {
  return (
    <div aria-hidden className="grid w-14 gap-1 text-xs text-foreground">
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-center gap-1">
          <span className="w-4 flex-none text-right text-xs">{sampleMarker(preset, index)}</span>
          <span className="h-0.5 flex-1 rounded-sm bg-input" />
        </div>
      ))}
    </div>
  )
}
