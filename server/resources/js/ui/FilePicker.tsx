import { forwardRef } from 'react'

type Props = { multiple?: boolean; directory?: boolean; onFiles: (files: FileList) => void }

export const FilePicker = forwardRef<HTMLInputElement, Props>(function FilePicker({ multiple = false, directory = false, onFiles }, ref) {
  return (
    <input
      ref={ref}
      type="file"
      multiple={multiple}
      hidden
      aria-hidden="true"
      tabIndex={-1}
      {...(directory ? { webkitdirectory: '' } : {})}
      onChange={(event) => {
        if (event.target.files) onFiles(event.target.files)
        event.target.value = ''
      }}
    />
  )
})
