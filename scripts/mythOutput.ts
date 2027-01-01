import { lstatSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// These are the two capture destinations used by the film and mythology guides.
// Select a constant path, never pass the raw CLI argument to a filesystem call.
export function mythOutput(requested = 'qa/v5') {
  if (requested !== 'qa/v5' && requested !== 'qa/v5/circles')
    throw new Error('Choose qa/v5 or qa/v5/circles for myth captures')
  return requested === 'qa/v5/circles' ? 'qa/v5/circles' : 'qa/v5'
}

export function prepareMythOutput(requested?: string) {
  const output = mythOutput(requested)
  let directory = ''
  for (const part of output.split('/')) {
    directory = join(directory, part)
    const entry = lstatSync(directory, { throwIfNoEntry: false })
    if (!entry) mkdirSync(directory)
    else if (!entry.isDirectory()) throw new Error('Capture paths must be ordinary directories')
  }
  return directory
}
