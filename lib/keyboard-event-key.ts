/** Safari / autofill sometimes emit keydown without `key`. */
export function keyboardEventKey(event: KeyboardEvent): string {
  const raw = event.key
  if (typeof raw === 'string' && raw.length > 0) return raw.toLowerCase()
  const code = event.code
  if (typeof code === 'string' && code.length > 0) return code.toLowerCase()
  return ''
}