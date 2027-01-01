import { describe, expect, it } from 'vitest'
import { mythOutput } from '../scripts/mythOutput'

describe('myth campaign captures', () => {
  it('preserves both documented capture destinations', () => {
    expect(mythOutput()).toBe('qa/v5')
    expect(mythOutput('qa/v5')).toBe('qa/v5')
    expect(mythOutput('qa/v5/circles')).toBe('qa/v5/circles')
  })
  it.each(['', '../captures', 'qa/v5/../../outside', '/tmp', 'C:\\captures', 'qa/v5/unknown'])(
    'rejects unsupported output %j before filesystem access',
    (path) => {
      expect(() => mythOutput(path)).toThrow('Choose qa/v5 or qa/v5/circles')
    },
  )
})
