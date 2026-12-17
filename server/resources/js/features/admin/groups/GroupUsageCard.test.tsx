import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { GroupUsageCard } from './GroupUsageCard'

test('the group page says where the group is used and links to the permissions explainer', () => {
  const html = renderToStaticMarkup(<GroupUsageCard usage={{ teamFolders: ['Handbook'], rules: [{ id: 5, name: 'No links for guests', effect: 'deny', enabled: true }] }} />)
  for (const text of ['Where this group is used', 'Handbook', 'No links for guests', 'Deny', 'href="/admin/permissions"']) expect(html).toContain(text)
  expect(renderToStaticMarkup(<GroupUsageCard usage={{ teamFolders: [], rules: [] }} />)).toContain('Nothing uses this group yet.')
})
