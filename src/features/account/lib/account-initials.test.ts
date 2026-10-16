import { describe, expect, it } from 'vitest'
import type { AccountDto } from '../types'
import { accountInitials } from './account-initials'

function account(fields: Partial<AccountDto>): AccountDto {
  return { email: 'ada@example.test', ...fields } as AccountDto
}

describe('accountInitials', () => {
  it('is the first and last initial, upper-cased', () => {
    expect(accountInitials(account({ firstName: 'ada', lastName: 'lovelace' }))).toBe('AL')
  })

  it('is the one initial there is when only one name is set', () => {
    expect(accountInitials(account({ firstName: 'Ada' }))).toBe('A')
    expect(accountInitials(account({ lastName: 'Lovelace' }))).toBe('L')
  })

  it("falls back to the email's first letter when there is no name", () => {
    expect(accountInitials(account({ email: 'grace@example.test', firstName: null, lastName: null }))).toBe('G')
    expect(accountInitials(account({ email: 'grace@example.test', firstName: '', lastName: '' }))).toBe('G')
  })

  it('is undefined with nothing to show, so the avatar shows the person icon', () => {
    expect(accountInitials(null)).toBeUndefined()
    expect(accountInitials(account({ email: '' }))).toBeUndefined()
  })
})
