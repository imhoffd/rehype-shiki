import type { Root } from 'hast'
import type { HighlighterCore } from 'shiki/core'
import type { VFile } from 'vfile'

import { SKIP, visit } from 'unist-util-visit'

import highlight from './highlight.js'

export type { Meta } from './parseMeta.js'

export interface Options {
  /**
  A Shiki highlighter with the languages and theme to use.
  */
  highlighter: HighlighterCore
  /**
  The name of a loaded theme. Defaults to the first one.
  */
  theme?: string
}

/**
A rehype plugin that highlights code blocks with Shiki.
*/
export default function rehypeShiki({
  highlighter,
  theme = highlighter.getLoadedThemes()[0],
}: Options): (tree: Root, file: VFile) => void {
  if (!theme) {
    throw new Error(
      'The highlighter has no themes. Load one to use rehypeShiki.',
    )
  }

  return (tree, file) => {
    visit(tree, 'element', (node, index, parent) => {
      const code = node.children.find((child) => child.type === 'element')

      if (
        !parent ||
        index === undefined ||
        node.tagName !== 'pre' ||
        code?.tagName !== 'code'
      ) {
        return
      }

      try {
        parent.children[index] = highlight(highlighter, theme, code)
      } catch (error) {
        // Adds the position of the code block to the message.
        file.fail(error as Error, node)
      }

      return SKIP
    })
  }
}
