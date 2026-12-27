import type { Element } from 'hast'
import type { HighlighterCore } from 'shiki/core'

import { createHash } from 'node:crypto'
import { isSpecialLang } from 'shiki/core'

import parseLanguage from './parseLanguage.js'
import parseMeta from './parseMeta.js'

const FOLDED_LINE = /^(\s*)⋯$/

/**
 * Split the diff symbol from the start of each line.
 */
const parseDiff = (
  lines: string[],
): { lines: string[]; symbols: string[] } => ({
  lines: lines.map((line) => line.slice(1)),
  symbols: lines.map((line, i) => {
    const symbol = line.charAt(0) || ' '

    if (!' +-'.includes(symbol)) {
      throw new Error(
        `Line ${i + 1} of a diff code block must start with ' ', '-', or '+': ${line}`,
      )
    }

    return symbol
  }),
})

interface LineNumbers {
  numbers: (string | undefined)[]
  /** Aligns the numbers to the right. */
  paddings: string[]
  /** Aligns single characters outside of the lines to the right. */
  blockPadding: string
}

/**
 * Number the lines, except for added ones, so that the numbers match the file
 * before the change.
 */
const numberLines = (
  lines: string[],
  symbols: string[] | undefined,
  start: number,
): LineNumbers => {
  let next = start
  const numbers = lines.map((_, i) =>
    symbols?.[i] === '+' ? undefined : String(next++),
  )
  // The last number is the widest.
  const width = String(Math.max(start, next - 1)).length

  return {
    numbers,
    paddings: numbers.map((number) =>
      ' '.repeat(width - (number?.length ?? 0)),
    ),
    blockPadding: ' '.repeat(width - 1),
  }
}

const checkContentHash = (content: string, expectedHash: string): void => {
  const hash = createHash('sha1').update(content).digest('hex')

  if (hash !== expectedHash) {
    throw new Error(
      `The content of a code block changed: its hash is '${hash}', but contentHash is '${expectedHash}'. Check that the surrounding text still matches the code, then update contentHash.`,
    )
  }
}

const checkLanguage = (highlighter: HighlighterCore, lang: string): void => {
  const langs = highlighter.getLoadedLanguages()

  if (!langs.includes(lang) && !isSpecialLang(lang)) {
    throw new Error(
      // eslint-disable-next-line unicorn/require-array-sort-compare -- these are all strings
      `Unknown code block language '${lang}'. The highlighter has: ${langs.toSorted().join(', ')}.`,
    )
  }
}

/** remark-rehype sets `meta` to the text after the language of a code fence. */
const getMetaString = ({ data }: Element): string | undefined =>
  data && 'meta' in data && typeof data.meta === 'string'
    ? data.meta
    : undefined

const toDataAttribute = (key: string): string =>
  `data-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`

const createSpan = (value: string, className: string): Element => ({
  type: 'element',
  tagName: 'span',
  properties: { class: className },
  children: [{ type: 'text', value }],
})

/**
 * Turn the code element of a code block into a highlighted pre element.
 */
export default function highlight(
  highlighter: HighlighterCore,
  theme: string,
  code: Element,
): Element {
  const { lang, diff } = parseLanguage(code)
  const meta = parseMeta(getMetaString(code))

  if (lang) {
    checkLanguage(highlighter, lang)
  }

  const inputLines = code.children
    .map((child) => (child.type === 'text' ? child.value : ''))
    .join('')
    .replace(/^\n+|\n+$/g, '')
    .split('\n')
  const { lines, symbols } = diff
    ? parseDiff(inputLines)
    : { lines: inputLines, symbols: undefined }
  const lineNumbers = meta.lineNumbers
    ? numberLines(lines, symbols, meta.lineNumbersOffset ?? 1)
    : undefined
  const content = lines.join('\n')

  if (meta.contentHash !== undefined) {
    checkContentHash(content, meta.contentHash)
  }

  const attributes = {
    ...Object.fromEntries(
      Object.entries(meta)
        // CSS can then check whether an attribute exists.
        .filter(([, value]) => value !== false)
        .map(([key, value]) => [toDataAttribute(key), String(value)]),
    ),
    'data-language': lang,
    // `|| undefined` leaves out empty attributes.
    'data-line-number-padding': lineNumbers?.blockPadding || undefined,
  }

  const root = highlighter.codeToHast(content, {
    lang: lang ?? 'text',
    theme,
    tabindex: false,
    transformers: [
      {
        line(node, lineNumber) {
          const i = lineNumber - 1
          const folded = FOLDED_LINE.exec(lines[i])

          if (folded) {
            this.addClassToHast(node, 'folded')
            node.children = [
              createSpan(folded[1], 'spaces'),
              createSpan('⋯', 'marker'),
            ]
          } else {
            Object.assign(node.properties, {
              'data-line-number': lineNumbers?.numbers[i],
              'data-line-number-padding': lineNumbers?.paddings[i] || undefined,
              'data-diff-symbol': symbols?.[i],
            })
          }

          // Shiki puts line breaks between the lines, but there they would
          // render as blank lines if CSS makes each line a block.
          node.children.push({ type: 'text', value: '\n' })
        },
        code(node) {
          node.children = this.lines
          Object.assign(node.properties, attributes)
        },
        pre(node) {
          Object.assign(node.properties, attributes)
        },
      },
    ],
  })

  return root.children[0] as Element
}
