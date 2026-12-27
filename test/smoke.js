// Checks the built package on the oldest Node.js version it supports, which
// Vitest doesn't run on. Build first, then run `node test/smoke.js`.
import assert from 'node:assert/strict'
import test from 'node:test'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { createCssVariablesTheme, createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import swift from 'shiki/langs/swift.mjs'
import { unified } from 'unified'

// Resolves to dist through `exports` in package.json, as it does for users.
import rehypeShiki from '@imhoff/rehype-shiki'

const highlighter = await createHighlighterCore({
  engine: createJavaScriptRegexEngine(),
  langs: [swift],
  themes: [createCssVariablesTheme()],
})

const render = async (markdown) =>
  String(
    await unified()
      .use(remarkParse)
      .use(remarkRehype)
      .use(rehypeShiki, { highlighter })
      .use(rehypeStringify)
      .process(markdown),
  )

test('highlights a diff with line numbers', async () => {
  const html = await render(
    '```swift-diff { lineNumbers: true }\n-let a = 1\n+let a = 2\n```\n',
  )

  assert.match(html, /<pre [^>]*data-language="swift"/)
  assert.match(html, /<span [^>]*data-line-number="1"[^>]*data-diff-symbol="-"/)
  assert.match(html, /<span [^>]*data-diff-symbol="\+"/)
  assert.match(html, /<span style="color:var\(--shiki-token-keyword\)">let</)
})

test('rejects an unknown language', async () => {
  await assert.rejects(
    render('```ruby\na\n```\n'),
    /Unknown code block language 'ruby'/,
  )
})
