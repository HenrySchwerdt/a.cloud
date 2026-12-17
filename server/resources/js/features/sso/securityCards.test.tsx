import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { AdminSecurityOverview } from '@/types/api'
import { PasswordPolicyCard } from './PasswordPolicyCard'
import { SessionsCard } from './SessionsCard'
import { TokensCard } from './TokensCard'

const overview: AdminSecurityOverview = {
  passwordMinLength: 12,
  totalSessions: 5,
  sessionUsers: [{ id: 1, displayName: 'Ada Admin', sessions: 3 }],
  tokenUsers: [{ id: 2, displayName: 'Grace Hopper', appPasswords: 2, agentTokens: 1 }],
}

describe('the security cards', () => {
  it('show the policy, the sessions and the tokens with their counts', () => {
    const html = renderToStaticMarkup(
      <>
        <PasswordPolicyCard minLength={overview.passwordMinLength} />
        <SessionsCard overview={overview} />
        <TokensCard users={overview.tokenUsers} />
      </>,
    )
    expect(html).toContain('value="12"')
    expect(html).toContain('5 sessions are active')
    expect(html).toContain('3 sessions')
    expect(html).toContain('Sign everyone else out')
    expect(html).toContain('2 app passwords, 1 agent tokens')
    expect(html).toContain('Revoke all')
  })
})
