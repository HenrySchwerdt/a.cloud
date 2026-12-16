import MuiSkeleton from '@mui/material/Skeleton'

type Props = { width?: number | string; height?: number | string; radius?: number | string; className?: string }

export function Skeleton({ width = '100%', height = 16, radius, className }: Props) {
  return <MuiSkeleton className={className} variant="rounded" animation="wave" width={width} height={height} sx={radius === undefined ? undefined : { borderRadius: radius }} />
}
