import Typography from '@mui/material/Typography'

export function HitText({ text }: { text: string }) {
  const pieces = text.split('\u0002')
  return (
    <Typography variant="body2" color="text.secondary">
      {pieces.map((piece, index) => {
        const [plain, marked] = piece.split('\u0001')
        return (
          <span key={index}>
            {plain}
            {marked ? <mark>{marked}</mark> : null}
          </span>
        )
      })}
    </Typography>
  )
}
