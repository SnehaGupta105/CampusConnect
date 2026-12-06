/**
 * Mirrors the backend rule (apps/accounts/serializers.py
 * validate_strong_password): min 8 chars, upper, lower, digit, special.
 * This is purely for the strength meter's UX — the backend remains the
 * source of truth and re-validates on submit.
 */
export function passwordChecks(password = '') {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /\d/.test(password),
    special: /[^\w\s]/.test(password),
  }
}

export function passwordScore(password = '') {
  const checks = passwordChecks(password)
  return Object.values(checks).filter(Boolean).length // 0-5
}

export function passwordStrengthLabel(score) {
  if (score <= 2) return { label: 'Weak', color: 'bg-red-500' }
  if (score <= 4) return { label: 'Medium', color: 'bg-amber-500' }
  return { label: 'Strong', color: 'bg-emerald-500' }
}
