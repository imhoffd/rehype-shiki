# `rehype-shiki`

Highlight code blocks in HTML with [`shiki`](https://github.com/shikijs/shiki).

Supports diffs, line numbers, and more.

## Install

```sh
npm i shiki @imhoff/rehype-shiki
```

This package requires Shiki 4. To upgrade from version 3, see
[Upgrading from Version 3](#upgrading-from-version-3).

## Use

This package is a [`rehype`](https://github.com/rehypejs/rehype) plugin.

To highlight code blocks in html, specify the code block language via
`data-language` attribute on the `<code>` element:

```js
import withShiki from '@imhoff/rehype-shiki'
import fromHtml from 'rehype-parse'
import toHtml from 'rehype-stringify'
import { createHighlighter } from 'shiki'
import { unified } from 'unified'

const doc = '<pre><code data-language="js">const hello = "World";</code></pre>'

async function createProcessor() {
  const highlighter = await createHighlighter({
    langs: ['js'],
    themes: ['github-dark'],
  })

  const processor = unified()
    .use(fromHtml)
    .use(withShiki, { highlighter })
    .use(toHtml)

  return processor
}

createProcessor()
  .then((processor) => processor.process(doc))
  .then((vfile) => {
    console.log(String(vfile))
  })
```

### Markdown

When used in a `unified` pipeline coming from Markdown, specify the code block
language via code block meta:

````js
import withShiki from '@imhoff/rehype-shiki'
import toHtml from 'rehype-stringify'
import fromMarkdown from 'remark-parse'
import toHast from 'remark-rehype'
import { createHighlighter } from 'shiki'
import { unified } from 'unified'

const doc = "```js\nconst hello = 'World';\n```\n"

async function createProcessor() {
  const highlighter = await createHighlighter({
    langs: ['js'],
    themes: ['github-dark'],
  })

  const processor = unified()
    .use(fromMarkdown)
    .use(toHast)
    .use(withShiki, { highlighter })
    .use(toHtml)

  return processor
}

createProcessor()
  .then((processor) => processor.process(doc))
  .then((vfile) => {
    console.log(String(vfile))
  })
````

### Languages and Themes

Load the languages and theme when you create the highlighter. The build fails if
a code block uses a language that isn't loaded.

The plugin uses the first theme of the highlighter. To use another one, set the
`theme` option to its name:

```js
unified().use(withShiki, { highlighter, theme: 'github-light' })
```

To set the colors with CSS variables, use Shiki's
[CSS variables theme](https://shiki.style/guide/theme-colors#css-variables-theme).

### Diffs

Append `-diff` to the language and then prepend `+`, `-`, or a space to each
line.

````markdown
```js-diff
 // create a variable
-var hello = 'World';
+const hello = 'World';
```
````

Diff symbols are added as `data-diff-symbol` attributes to the final HTML.

### Line Numbers

Line numbers are added as `data-line-number` attributes to the final HTML. An
additional `data-line-number-padding` attribute is added for convenience when
adding start or end padding.

To enable this feature, set `lineNumbers` to `true`. You can offset the line
numbers by using `lineNumbersOffset`:

````markdown
```js { lineNumbers: true, lineNumbersOffset: 3 }
// this will begin at line 3

// create a variable
const hello = 'World'
```
````

### Content Hashes

Use this feature to throw an error during build when the content of a code block
changes. This can be useful as a reminder to developers to update references
(line or column numbers, variable names, etc) when changing a code block.

As an example, lets say we start with the following markdown:

````markdown
Set the `hello` variable.

```js { contentHash: 'a4eba64ee868c1bf2f7f3627ab7f92c610ebc342' }
const hello = 'World'
```
````

Then, someone changes the code block, renaming `hello` to `goodbye`:

````markdown
Set the `hello` variable.

```js { contentHash: 'a4eba64ee868c1bf2f7f3627ab7f92c610ebc342' }
const goodbye = 'World'
```
````

The build will fail with an error that starts with "The content of a code block
changed: its hash is '...'", reminding the developer to update any references to
the code block.

After the references and content hash are changed, the build succeeds again:

````markdown
Set the `goodbye` variable.

```js { contentHash: '7b3c99390c68ab96eb9a2e293f2d5b84060b0acd' }
const goodbye = 'World'
```
````

### Other Options

- `file`: the name of the file, as `data-file`.
- `contentBefore` and `contentAfter`: whether the file has more content before
  or after the code, as `data-content-before` and `data-content-after`.

The build fails if the options are not a JSON5 object, or if an option is
unknown or has the wrong type.

### Folded Lines

To show that you left out some code, use a line with only `⋯`. The line gets the
`folded` class.

## Upgrading from Version 3

- Upgrade to Shiki 4, and create the highlighter with `createHighlighter`. You
  now need to list its languages and themes.
- If you use the CSS variables theme, create it with `createCssVariablesTheme`
  and rename `--shiki-color-text` to `--shiki-foreground` and
  `--shiki-color-background` to `--shiki-background`.
- Unknown options, options with the wrong type, and unknown languages now fail
  the build.
- Options that are `false` no longer add a data attribute.
- A line that has code before a `⋯` is no longer folded.
- The minimum version of Node.js is now 20.

## Development

```sh
pnpm install
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

## Releasing

Run `npm version <patch|minor|major>`, then `git push --follow-tags`. CI
publishes tags that start with `v` to npm.

npm trusts the `ci.yml` workflow in `imhoffd/rehype-shiki` to publish the
package, so there is no token to manage. This is set under Trusted Publisher in
the package's settings on npm.
