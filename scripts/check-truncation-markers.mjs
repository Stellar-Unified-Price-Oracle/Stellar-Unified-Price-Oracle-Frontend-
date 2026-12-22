#!/usr/bin/env node
/**
 * Truncation / placeholder marker check (#1167).
 *
 * Fails CI when a git-tracked text file contains a marker left behind by a
 * tool that clipped the file or by an author who stubbed out the body:
 *   - `truncated ... chars`
 *   - `... rest of file`
 *   - `// existing code here`
 *
 * Usage: node scripts/check-truncation-markers.mjs
 * Exit code 0 = clean, 1 = at least one marker found.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const MARKERS = [
  { id: 'truncated-chars', re: /truncated\b[^\n]*\bchars\b/i },
  { id: 'rest-of-file', re: /\.\.\.\s*rest of file/i },
  { id: 'existing-code-here', re: /\/\/\s*existing code here/i },
]

// Binary / generated / vendored paths that are never hand-edited.
const IGNORE_PATHS = [
  /^package-lock\.json$/,
  /^public\/mockServiceWorker\.js$/,
  /^\.github\/bundle-size-history\.jsonl$/,
  /^docs\/issues\//,
  /^scripts\/check-truncation-markers\.mjs$/,
]

function trackedFiles() {
  const out = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  return out.split('\0').filter(Boolean)
}

function isBinary(buffer) {
  return buffer.includes(0)
}

const findings = []

for (const file of trackedFiles()) {
  if (IGNORE_PATHS.some((re) => re.test(file))) continue

  let buffer
  try {
    buffer = readFileSync(file)
  } catch {
    continue // deleted in the working tree but still tracked
  }
  if (isBinary(buffer)) continue

  const lines = buffer.toString('utf8').split('\n')
  lines.forEach((line, index) => {
    for (const marker of MARKERS) {
      if (marker.re.test(line)) {
        findings.push(`${file}:${index + 1}: [${marker.id}] ${line.trim()}`)
      }
    }
  })
}

if (findings.length > 0) {
  console.error('check-truncation-markers: truncated or placeholder content found:')
  for (const finding of findings) console.error(`  ${finding}`)
  console.error(
    `\n${findings.length} marker(s) found. Restore the full file or remove the placeholder.`
  )
  process.exit(1)
}

console.log('check-truncation-markers: no truncation or placeholder markers found')
