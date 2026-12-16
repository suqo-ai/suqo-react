import { describe, expect, it } from 'vitest'

import {
  DEFAULT_ORIGIN,
  frameUrl,
  hostedCheckoutUrl,
  LIVE_ORIGIN,
  normaliseOrigin,
  SANDBOX_ORIGIN,
} from '../src/urls'

const MERCHANT = 'https://merchant.example'

describe('normaliseOrigin', () => {
  it('falls back to the default when the merchant names no origin', () => {
    expect(normaliseOrigin(undefined)).toBe(DEFAULT_ORIGIN)
    expect(normaliseOrigin('')).toBe(DEFAULT_ORIGIN)
  })

  it('strips trailing slashes, so the built path never doubles one', () => {
    expect(normaliseOrigin('https://pay.suqo.ai/')).toBe('https://pay.suqo.ai')
    expect(normaliseOrigin('https://pay.suqo.ai///')).toBe('https://pay.suqo.ai')
  })

  it('strips surrounding whitespace — these arrive from env vars and JSX props', () => {
    // The URL parser tolerates a stray space; string concatenation does not.
    expect(normaliseOrigin('  https://pay.suqo.ai  ')).toBe('https://pay.suqo.ai')
    expect(normaliseOrigin('   ')).toBe(DEFAULT_ORIGIN)
  })

  it('picks the origin for `mode` when no explicit origin is given', () => {
    expect(normaliseOrigin(undefined, 'live')).toBe(LIVE_ORIGIN)
    expect(normaliseOrigin(undefined, 'sandbox')).toBe(SANDBOX_ORIGIN)
    expect(normaliseOrigin(undefined, undefined)).toBe(SANDBOX_ORIGIN)
  })

  it('lets an explicit origin override `mode`', () => {
    expect(normaliseOrigin('https://pay.suqo.ai', 'live')).toBe('https://pay.suqo.ai')
    expect(normaliseOrigin('  ', 'live')).toBe(LIVE_ORIGIN)
  })
})

describe('frameUrl', () => {
  it('points at /c/<id> with the parent origin in the hash', () => {
    expect(frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT)).toBe(
      `https://pay.suqo.ai/c/cks_abc#parentOrigin=${encodeURIComponent(MERCHANT)}`
    )
  })

  it('never puts the parent origin in the query string', () => {
    // NPS appends its own return params with a literal `?` instead of `&`, so anything in a
    // query string that reaches a gateway comes back mangled and swallows its transaction id.
    const url = frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT)

    expect(url).not.toContain('?')
    expect(url.indexOf('#')).toBeGreaterThan(-1)
  })

  it('encodes a session id that would otherwise change the path', () => {
    expect(frameUrl('https://pay.suqo.ai', 'a/b?c#d', MERCHANT)).toContain('/c/a%2Fb%3Fc%23d')
  })

  it('stays byte-identical to the 3-argument call when no theme params are given', () => {
    expect(frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT)).toBe(
      frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT, {})
    )
  })

  it('appends a single theme param after parentOrigin', () => {
    expect(frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT, { theme: 'dark' })).toBe(
      `https://pay.suqo.ai/c/cks_abc#parentOrigin=${encodeURIComponent(MERCHANT)}&theme=dark`
    )
  })

  it('appends multiple colour params in THEME_HASH_PARAMS order, regardless of input order', () => {
    const url = frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT, {
      primaryColor: '#00A86B',
      backgroundColor: '#101010',
    })
    expect(url).toBe(
      `https://pay.suqo.ai/c/cks_abc#parentOrigin=${encodeURIComponent(MERCHANT)}` +
        '&backgroundColor=%23101010&primaryColor=%2300A86B'
    )
  })

  it('skips an empty or whitespace-only theme value, not emitting the key at all', () => {
    const url = frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT, {
      theme: '',
      primaryColor: '   ',
    })
    expect(url).toBe(`https://pay.suqo.ai/c/cks_abc#parentOrigin=${encodeURIComponent(MERCHANT)}`)
  })

  it('percent-encodes a colour value containing structural URL characters', () => {
    const url = frameUrl('https://pay.suqo.ai', 'cks_abc', MERCHANT, {
      primaryColor: '#00A86B&evil=1',
    })
    expect(url).toContain(`primaryColor=${encodeURIComponent('#00A86B&evil=1')}`)
    expect(url.split('#').length).toBe(2) // exactly one '#', no second fragment opened
  })

  it('joins parentOrigin and theme params with one # and one &, never two #s', () => {
    const url = frameUrl('https://pay.suqo.ai', 'a/b?c#d', MERCHANT, { theme: 'dark' })
    expect(url.split('#').length).toBe(2)
    expect(url.endsWith('&theme=dark')).toBe(true)
  })
})

describe('hostedCheckoutUrl', () => {
  it('is the same id on the hosted route — no conversion call', () => {
    expect(hostedCheckoutUrl('https://pay.suqo.ai', 'cks_abc')).toBe(
      'https://pay.suqo.ai/checkout/cks_abc'
    )
  })
})
