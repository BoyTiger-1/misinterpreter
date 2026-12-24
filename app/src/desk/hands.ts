// Every student writes in their own hand, chosen from their name so it never changes.
export const HANDS = [
  { css: 'hand-a', font: 'Kalam', size: 1 },
  { css: 'hand-b', font: 'Caveat', size: 1.22 },
  { css: 'hand-c', font: 'Patrick Hand', size: 1.06 },
  { css: 'hand-d', font: 'Gaegu', size: 1.12 },
  { css: 'hand-e', font: 'Reenie Beanie', size: 1.38 },
]
export function handOf(name: string) {
  let h = 7
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return HANDS[h % HANDS.length]
}
