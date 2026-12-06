/** Plain-language label for a match score (scores top out near 0.85 without a photo, so a raw
 * percentage would look weaker than it is). */
export function matchLabel(score) {
  if (score >= 0.55) return 'Strong match'
  if (score >= 0.42) return 'Likely match'
  return 'Possible match'
}
