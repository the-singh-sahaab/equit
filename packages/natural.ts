// Length-preserving edits let a spoken sentence point back to the untouched Markdown.
const spaces = (s: string) => ' '.repeat(s.length)
export function readingLine(line: string, code: boolean, fence: boolean) {
  if (fence) return spaces(line)
  if (code) return line
  const trimmed = line.trim()
  if (
    /^[-*_~]{3,}$/.test(trimmed.replace(/\s/g, '')) ||
    (trimmed.includes('|') && /^[|:\s-]+$/.test(trimmed))
  )
    return spaces(line)
  const table = /^\s*\|/.test(line) || /\s\|\s/.test(line)
  let text = (/^\s*#{1,6}\s/.test(line) ? line.replace(/\s+#+\s*$/, spaces) : line)
    .replace(/^\s*(?:>\s*)*(?:#{1,6}\s+|[-*+•]\s+(?:\[[ xX]\]\s+)?|$)/, spaces)
    .replace(/^\s*(?:>\s*)+/, spaces)
    .replace(/!?\[([^\[\]\n]*)\]\([^)\n]*\)/g, (whole: string, label: string) =>
      label.padEnd(whole.length),
    )
    .replace(/`+/g, spaces)
    .replace(
      /(?<![\p{L}\p{N}*_~])(?:\*{1,3}|_{1,3}|~~)(?=[^\s*_~])|(?<=[^\s*_~])(?:\*{1,3}|_{1,3}|~~)(?![\p{L}\p{N}*_~])/gu,
      spaces,
    )
    .replace(/#{2,}/g, spaces)
    .replace(/^(\s*\d{1,3})[.)](?=\s+\S)/, '$1,')
  if (table) text = text.replace(/^\s*\||\|\s*$/g, spaces).replaceAll('|', ',')
  return text
}

export function prices(text: string) {
  return text.replace(
    /\$(\d+(?:,\d{3})*)(?:\.(\d{1,2}))?(?![\w]|\.\d|,\d)/g,
    (_, dollars: string, fraction?: string) => {
      const cents = Number(fraction?.padEnd(2, '0') ?? 0)
      const amount = `${dollars} ${dollars === '1' ? 'dollar' : 'dollars'}`
      return cents ? `${amount} and ${cents} ${cents === 1 ? 'cent' : 'cents'}` : amount
    },
  )
}

export function conversational(text: string, code: boolean) {
  // Keep the content of code. Use punctuation as phrasing instead of naming each mark.
  const words = text
    .replace(/[→➜➝➡⇒]/gu, ', ')
    .replaceAll('×', ' times ')
    .replace(/(?<=\d)·(?=\d)/g, ' times ')
    .replaceAll('·', ', ')
    .replaceAll('÷', ' divided by ')
    .replaceAll('−', ' minus ')
    .replaceAll('≤', ' less than or equal to ')
    .replaceAll('≥', ' greater than or equal to ')
    .replaceAll('≠', ' does not equal ')
    .replaceAll('≈', ' approximately ')
    .replaceAll('±', ' plus or minus ')
    .replaceAll('√', ' square root of ')
    .replaceAll('∞', ' infinity ')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]/gu, ' ')
    .replace(/\bhttps?:\/\/(?:www\.)?/gi, '')
    .replace(/\b([CcFf])#/g, '$1 sharp')
    .replace(/(\d)\s*\*\s*(?=\d)/g, '$1 times ')
    .replace(/(\w)\s*\*\*\s*(?=\w)/g, '$1 to the power of ')
    .replace(/\*/g, ' times ')
    .replace(/(\d)\s*%/g, '$1 percent')
    .replace(/^\s*,\s*/, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:!?])/g, '$1')
    .replace(/([,;:])(?=[^\s\d])/g, '$1 ')
    .replace(/[“”"`]/g, '')
    .replace(/[(){}\[\]|]/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (code) return words
  return words
    .replace(/^Here is (?=\S)/, "Here's ")
    .replace(/^That is (?=\S)/, "That's ")
    .replace(/^It is (?=\S)/, "It's ")
    .replace(/^You are (?=\S)/, "You're ")
    .replace(/^We are (?=\S)/, "We're ")
    .replace(/^Let us (?=\S)/, "Let's ")
    .replace(/^Do not (?=\S)/, "Don't ")
    .replace(/\s+[—–]\s+/g, ', ')
}
