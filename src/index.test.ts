import { createHash } from 'node:crypto'
import rehypeParse from 'rehype-parse'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import {
  type HighlighterCore,
  createCssVariablesTheme,
  createHighlighterCore,
} from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import swift from 'shiki/langs/swift.mjs'
import xml from 'shiki/langs/xml.mjs'
import minLight from 'shiki/themes/min-light.mjs'
import { unified } from 'unified'
import { beforeAll, describe, expect, it } from 'vitest'

import rehypeShiki from './index.js'

const engine = createJavaScriptRegexEngine()
let highlighter: HighlighterCore

beforeAll(async () => {
  highlighter = await createHighlighterCore({
    engine,
    langs: [swift, xml],
    themes: [createCssVariablesTheme(), minLight],
  })
})

const renderMarkdown = async (
  markdown: string,
  theme?: string,
): Promise<string> => {
  const file = await unified()
    .use(remarkParse)
    .use(remarkRehype)
    .use(rehypeShiki, { highlighter, theme })
    .use(rehypeStringify)
    .process(markdown)

  return String(file)
}

const render = async (info: string, code: string): Promise<string> =>
  renderMarkdown(`\`\`\`${info}\n${code}\n\`\`\`\n`)

const getTag = (html: string, name: string): string =>
  new RegExp(`<${name}[^>]*>`).exec(html)?.[0] ?? ''

/**
The opening tag and the text of each line.
*/
const getLines = (html: string): { tag: string; text: string }[] =>
  html
    .split(/(?=<span class="line)/)
    .slice(1)
    .map((line) => ({
      tag: getTag(line, 'span'),
      text: line.replace(/<[^>]*>/g, ''),
    }))

const getAttributes = (html: string, name: string): (string | undefined)[] =>
  getLines(html).map(
    ({ tag }) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1],
  )

const sha1 = (text: string): string =>
  createHash('sha1').update(text).digest('hex')

describe('rehypeShiki', () => {
  it('highlights Markdown with the first theme', async () => {
    const html = await render('swift', 'let a = 1\n\nlet b = 2')

    expect(getTag(html, 'pre')).toMatch(/class="shiki[ "]/)
    expect(getTag(html, 'pre')).toContain('data-language="swift"')
    expect(getTag(html, 'code')).toContain('data-language="swift"')
    expect(html).toContain(
      '<span style="color:var(--shiki-token-keyword)">let</span>',
    )
    // Each line ends with its own line break, with nothing between the lines.
    expect(getLines(html)).toEqual([
      { tag: '<span class="line">', text: 'let a = 1\n' },
      { tag: '<span class="line">', text: '\n' },
      { tag: '<span class="line">', text: 'let b = 2\n' },
    ])
  })

  it('uses the theme option', async () => {
    const html = await renderMarkdown('```swift\nlet a = 1\n```', 'min-light')

    expect(getTag(html, 'pre')).toContain('class="shiki min-light"')
  })

  it('requires a theme', async () => {
    const empty = await createHighlighterCore({ engine, langs: [], themes: [] })

    expect(() => rehypeShiki({ highlighter: empty })).toThrow(
      'The highlighter has no themes',
    )
  })

  it('highlights HTML with a data-language attribute', async () => {
    const file = await unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeShiki, { highlighter })
      .use(rehypeStringify)
      .process(
        '<pre><code data-language="swift-diff">+let a = 1</code></pre><pre>b</pre>',
      )

    expect(String(file)).toContain('data-language="swift"')
    expect(String(file)).toContain('data-diff-symbol="+"')
    expect(String(file)).toContain('<pre>b</pre>')
  })

  it('renders code without a language as plain text', async () => {
    const html = await render('', 'let a = 1')

    expect(getTag(html, 'pre')).toMatch(/class="shiki[ "]/)
    expect(html).not.toContain('data-language')
    expect(html).not.toContain('--shiki-token')
    expect(getLines(html).map(({ text }) => text)).toEqual(['let a = 1\n'])
  })

  it('leaves inline code alone', async () => {
    await expect(renderMarkdown('`let a = 1`')).resolves.toBe(
      '<p><code>let a = 1</code></p>',
    )
  })

  it('moves diff symbols into attributes', async () => {
    const html = await render(
      'swift-diff',
      ' let a = 1\n-let b = 2\n+let b = 3\n\n }',
    )

    expect(getTag(html, 'pre')).toContain('data-language="swift"')
    expect(getAttributes(html, 'data-diff-symbol')).toEqual([
      ' ',
      '-',
      '+',
      ' ',
      ' ',
    ])
    expect(getLines(html).map(({ text }) => text)).toEqual([
      'let a = 1\n',
      'let b = 2\n',
      'let b = 3\n',
      '\n',
      '}\n',
    ])
  })

  it('rejects diff lines without a diff symbol', async () => {
    await expect(render('swift-diff', ' let a = 1\nlet b = 2')).rejects.toThrow(
      "Line 2 of a diff code block must start with ' ', '-', or '+': let b = 2",
    )
  })

  it('numbers lines from 1', async () => {
    const html = await render('swift { lineNumbers: true }', 'a\nb')

    expect(getTag(html, 'pre')).toContain('data-line-numbers="true"')
    expect(getAttributes(html, 'data-line-number')).toEqual(['1', '2'])
    expect(html).not.toContain('data-line-number-padding')
  })

  it('numbers lines from an offset, skips added lines, and pads', async () => {
    const html = await render(
      'swift-diff { lineNumbers: true, lineNumbersOffset: 8 }',
      ' a\n-b\n+c\n d',
    )

    expect(getTag(html, 'pre')).toContain('data-line-numbers-offset="8"')
    expect(getTag(html, 'pre')).toContain('data-line-number-padding=" "')
    expect(getTag(html, 'code')).toContain('data-line-number-padding=" "')
    expect(getAttributes(html, 'data-line-number')).toEqual([
      '8',
      '9',
      undefined,
      '10',
    ])
    expect(getAttributes(html, 'data-line-number-padding')).toEqual([
      ' ',
      ' ',
      '  ',
      undefined,
    ])
  })

  it('turns options into attributes, without false ones', async () => {
    const html = await render(
      "swift { file: '*App.swift', contentBefore: true, contentAfter: false }",
      'a',
    )

    expect(getTag(html, 'pre')).toContain('data-file="*App.swift"')
    expect(getTag(html, 'pre')).toContain('data-content-before="true"')
    expect(html).not.toContain('data-content-after')
  })

  it('renders folded lines', async () => {
    const html = await render(
      'swift-diff { lineNumbers: true }',
      ' func a() {\n     ⋯\n }',
    )

    expect(html).toContain(
      '<span class="line folded"><span class="spaces">    </span><span class="marker">⋯</span>\n</span>',
    )
    // Folded lines have no number, but still count as one line.
    expect(getAttributes(html, 'data-line-number')).toEqual([
      '1',
      undefined,
      '3',
    ])
  })

  it('accepts a matching content hash, without the diff symbols', async () => {
    const hash = sha1('let a = 1\n\nlet a = 2')

    await expect(
      render(
        `swift-diff { contentHash: '${hash}' }`,
        '-let a = 1\n\n+let a = 2',
      ),
    ).resolves.toContain(`data-content-hash="${hash}"`)
  })

  it('rejects a content hash that does not match', async () => {
    await expect(
      render(`swift { contentHash: '${sha1('let a = 1')}' }`, 'let a = 2'),
    ).rejects.toThrow(
      `its hash is '${sha1('let a = 2')}', but contentHash is '${sha1('let a = 1')}'`,
    )
  })

  it.each(['ruby', 'ruby-diff', 'constructor'])(
    'rejects the unknown language %s',
    async (lang) => {
      await expect(render(lang, ' a')).rejects.toThrow(
        `Unknown code block language '${lang.replace('-diff', '')}'. The highlighter has: java, swift, xml.`,
      )
    },
  )

  it.each([
    ['{ file: ', 'Code block options are not a valid JSON5 object: { file:'],
    ['App.swift', 'Code block options are not a valid JSON5 object: App.swift'],
    ['[1]', 'Code block options must be a JSON5 object: [1]'],
    ['{ lineNumber: true }', "Unknown code block option 'lineNumber'"],
    [
      "{ lineNumbers: 'yes' }",
      "Code block option 'lineNumbers' must be a boolean, but got: 'yes'",
    ],
  ])('rejects the options %s', async (meta, message) => {
    await expect(render(`swift ${meta}`, 'a')).rejects.toThrow(message)
  })

  it('reports the position of the code block', async () => {
    await expect(
      renderMarkdown('Text\n\n```ruby\na\n```\n'),
    ).rejects.toMatchObject({ line: 3, column: 1 })
  })
})
