export const usernamePattern = /^[A-Za-z0-9_]{3,24}$/
export const usernameHint = 'Use 3–24 letters, numbers, or underscores.'

export function passwordError(password) {
  if (password.length < 8) return 'Use at least 8 characters.'
  if (new TextEncoder().encode(password).length > 72) return 'Use at most 72 UTF-8 bytes.'
  return ''
}
