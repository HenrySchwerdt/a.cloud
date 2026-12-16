import { describe, expect, test } from 'vitest'
import { lint } from './lint.ts'

const page = 'resources/js/pages/files/Sample.tsx'
const hook = 'resources/js/ui/hooks/useSample.ts'
const unitTest = 'resources/js/features/files/sample.test.ts'

const rules = (messages: string[]) => messages.map((message) => message.slice(0, message.indexOf(':')))

describe('switching checks off', () => {
  test('eslint-disable has no effect and is reported', async () => {
    const messages = await lint('/* eslint-disable */\nexport const a: any = 1\n', page)
    expect(rules(messages)).toEqual(expect.arrayContaining(['acloud/no-comments', '@typescript-eslint/no-explicit-any', 'parse']))
    expect(rules(await lint('export const a: any = 1 // eslint-disable-line\n', page))).toContain('@typescript-eslint/no-explicit-any')
  })

  test.each(['@ts-ignore', '@ts-expect-error', '@ts-nocheck'])('%s is banned in every TypeScript file', async (directive) => {
    expect(rules(await lint(`// ${directive}\nexport const a = 1\n`, 'resources/e2e/sample.spec.ts'))).toContain('@typescript-eslint/ban-ts-comment')
    expect(rules(await lint(`// ${directive}\nexport const a = 1\n`, 'scripts/sample.ts'))).toContain('acloud/no-comments')
  })

  test('any is banned in mocks, scripts and tests too', async () => {
    for (const file of ['resources/mock/sample.ts', 'scripts/sample.ts', unitTest]) {
      expect(rules(await lint('export const f = (x: any) => x\n', file))).toContain('@typescript-eslint/no-explicit-any')
    }
    expect(await lint('export const any = 1\n', page)).toEqual([])
  })
})

describe('comments outside TypeScript', () => {
  test('CSS comments are banned', async () => {
    expect(await lint('a { color: red; }\n/* why */\n', 'resources/css/sample.css')).toEqual([expect.stringContaining('acloud/no-comments')])
  })

  test('slashes in CSS strings and urls are not comments', async () => {
    expect(await lint("a { background: url(//cdn.example/x.png); content: '/* no */'; }\n", 'resources/js/ui/Sample.module.css')).toEqual([])
  })

  test('JSX comments are banned', async () => {
    expect(rules(await lint('export function A() {\n  return <div>{/* why */}</div>\n}\n', page))).toContain('acloud/no-comments')
  })
})

describe('hiding a banned function', () => {
  test('renaming, destructuring and member access do not hide an effect', async () => {
    expect(await lint("import { useEffect as run } from 'react'\nrun(() => undefined)\n", page)).toHaveLength(1)
    expect(await lint("import * as React from 'react'\nconst { useEffect } = React\nexport const e = useEffect\n", page)).not.toEqual([])
  })

  test('renaming, destructuring and member access do not hide a timer, also in hooks', async () => {
    expect((await lint('const { setTimeout: later } = window\nlater(() => undefined, 1)\n', hook))[0]).toContain('ui/timers.ts')
    expect((await lint('export const later = globalThis.setInterval\n', hook))[0]).toContain('ui/timers.ts')
    expect((await lint("import { setTimeout as later } from 'node:timers'\nexport const a = later\n", page))[0]).toContain('ui/timers.ts')
  })

  test('object keys and type members with those names are fine', async () => {
    expect(await lint('export const a = { useEffect: 1, setTimeout: 2 }\nexport type T = { setTimeout: number }\n', page)).toEqual([])
  })
})

describe('tests', () => {
  test('may use timers but not effects or the network', async () => {
    expect(await lint('export function wait() {\n  return setTimeout(() => undefined, 1)\n}\n', unitTest)).toEqual([])
    expect((await lint("import { useEffect } from 'react'\nexport const e = useEffect\n", unitTest))[0]).toContain('page props')
    expect((await lint('export const load = () => fetch("/x")\n', unitTest))[0]).toContain('resources/js/http')
  })

  test('test-utils may not use timers', async () => {
    expect((await lint('export const wait = () => setTimeout(() => undefined, 1)\n', 'resources/js/test-utils.ts'))[0]).toContain('ui/timers.ts')
  })
})

describe('network access', () => {
  test('window.fetch and XMLHttpRequest through a member are banned outside http', async () => {
    expect((await lint("export const load = () => window.fetch('/y')\n", hook))[0]).toContain('resources/js/http')
    expect((await lint('export const request = new window.XMLHttpRequest()\n', hook))[0]).toContain('resources/js/http')
    expect(await lint("export const load = () => window.fetch('/y')\n", 'resources/js/http/client.ts')).toEqual([])
  })

  test.each(['ky', 'got', 'superagent', 'ofetch', 'redaxios', 'axios/unsafe'])('the HTTP client %s is banned', async (name) => {
    expect((await lint(`import client from '${name}'\nexport const a = client\n`, page))[0]).toContain('resources/js/http')
  })
})

describe('client routers and server-state caches', () => {
  const names = ['wouter', '@remix-run/router', 'next/router', 'next/navigation', '@reach/router', 'navigo', 'react-query', 'swr/infinite', '@apollo/client', 'urql', '@urql/core', 'react-fetching-library']

  test.each(names)('%s cannot be imported statically', async (name) => {
    expect((await lint(`import lib from '${name}'\nexport const a = lib\n`, 'resources/js/ui/Sample.ts'))[0]).toContain('No client router')
  })

  test.each(['swr', '@tanstack/react-query/build', 'next/navigation'])('%s cannot be loaded with import(), also in tests, and require is banned everywhere', async (name) => {
    expect((await lint(`export const lib = () => import('${name}')\n`, 'resources/js/ui/Sample.ts'))[0]).toContain('No client router')
    expect((await lint(`export const lib = () => import('${name}')\n`, unitTest))[0]).toContain('No client router')
    expect(rules(await lint(`export const lib = require('${name}')\n`, unitTest))).toContain('@typescript-eslint/no-require-imports')
  })

  test('similar names are fine', async () => {
    expect(await lint("export const lib = () => import('swrx')\n", 'resources/js/ui/Sample.ts')).toEqual([])
  })
})

describe('React rules', () => {
  test('rules of hooks, exhaustive deps and set state in effect are errors', async () => {
    const conditional = "import { useState } from 'react'\nexport function A({ on }: { on: boolean }) {\n  if (on) useState(1)\n  return null\n}\n"
    expect(rules(await lint(conditional, page))).toContain('react-hooks/rules-of-hooks')
    const effect = "import { useEffect, useState } from 'react'\nexport function useA(value: number) {\n  const [seen, setSeen] = useState(0)\n  useEffect(() => {\n    setSeen(value)\n  }, [])\n  return seen\n}\n"
    const found = rules(await lint(effect, hook))
    expect(found).toEqual(expect.arrayContaining(['react-hooks/exhaustive-deps', 'react-hooks/set-state-in-effect']))
  })
})
