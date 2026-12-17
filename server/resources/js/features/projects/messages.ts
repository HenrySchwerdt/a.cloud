import { deProjects } from '@/i18n/de/projects'
import { deProjectsTools } from '@/i18n/de/projectsTools'
import { enProjects } from '@/i18n/en/projects'
import { enProjectsTools } from '@/i18n/en/projectsTools'
import { interpolate, useLocale, type Locale } from '@/i18n'

type Params = Record<string, string | number>
const enAll = { ...enProjects, ...enProjectsTools }
const deAll = { ...deProjects, ...deProjectsTools }
export type ProjectsKey = keyof typeof enAll
type PluralBase = { [K in ProjectsKey]: K extends `${infer Base}.other` ? Base : never }[ProjectsKey]

export type ProjectsTranslator = {
  (key: ProjectsKey, params?: Params): string
  plural: (base: PluralBase, count: number, params?: Params) => string
  by: (key: string, params?: Params) => string
  locale: Locale
}

const catalogues: Record<Locale, Record<ProjectsKey, string>> = { en: enAll, de: deAll }

function plain(table: Record<string, string>, key: string): string {
  return table[key] ?? key
}

export function projectsTranslator(locale: Locale): ProjectsTranslator {
  const table: Record<string, string> = catalogues[locale]
  const translate = (key: ProjectsKey, params?: Params) => interpolate(plain(table, key), params, locale)
  const plural = (base: PluralBase, count: number, params?: Params) => {
    const category = new Intl.PluralRules(locale).select(count) === 'one' ? 'one' : 'other'
    return interpolate(plain(table, `${base}.${category}`), { n: count, ...params }, locale)
  }
  const by = (key: string, params?: Params) => interpolate(plain(table, key), params, locale)
  return Object.assign(translate, { plural, by, locale })
}

export function useProjectsT(): ProjectsTranslator {
  return projectsTranslator(useLocale())
}
