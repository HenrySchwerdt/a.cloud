import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'

export const cwd = fileURLToPath(new URL('..', import.meta.url))

const untyped = new ESLint({
  cwd,
  overrideConfig: [
    {
      languageOptions: { parserOptions: { projectService: false } },
      rules: { '@typescript-eslint/switch-exhaustiveness-check': 'off' },
    },
  ],
})

export async function lint(code: string, filePath: string): Promise<string[]> {
  const [result] = await untyped.lintText(code, { filePath: `${cwd}${filePath}` })
  return (result?.messages ?? []).map((message) => `${message.ruleId ?? 'parse'}: ${message.message}`)
}
