export const COVERS = ['blue', 'green', 'yellow', 'red', 'purple', 'grey'] as const

const GRADIENTS: Record<string, string> = {
  blue: 'linear-gradient(120deg, #a8c7fa, #d3e3fd)',
  green: 'linear-gradient(120deg, #a8dab5, #c4eed0)',
  yellow: 'linear-gradient(120deg, #fde293, #feefc3)',
  red: 'linear-gradient(120deg, #f6aea9, #fad2cf)',
  purple: 'linear-gradient(120deg, #d7aefb, #e9d2fd)',
  grey: 'linear-gradient(120deg, #c4c7c5, #e3e3e3)',
}

export function coverBackground(name: string): string | null {
  return GRADIENTS[name] ?? null
}
