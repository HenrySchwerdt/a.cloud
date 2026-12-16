export function askText(message: string, initial: string): string | null {
  return window.prompt(message, initial)
}
