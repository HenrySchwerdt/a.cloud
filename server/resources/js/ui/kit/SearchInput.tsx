import InputBase, { type InputBaseProps } from '@mui/material/InputBase'

export function SearchInput(props: InputBaseProps) {
  return (
    <InputBase type="search" fullWidth sx={{ fontSize: '1rem', '& input::placeholder': { color: 'text.secondary', opacity: 1 } }} {...props} />
  )
}
