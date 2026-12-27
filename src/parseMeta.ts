import json5 from 'json5'

/**
The options that can follow the language of a code fence. Each one becomes a
data attribute, such as `data-line-numbers`.
*/
export interface Meta {
  /**
  The name of the file that the code is in.
  */
  file?: string
  /**
  Whether to number the lines.
  */
  lineNumbers?: boolean
  /**
  The number of the first line.
  */
  lineNumbersOffset?: number
  /**
  Whether the file has more content before the code.
  */
  contentBefore?: boolean
  /**
  Whether the file has more content after the code.
  */
  contentAfter?: boolean
  /**
  The SHA-1 hash of the code, without diff symbols.
  */
  contentHash?: string
}

const metaTypes: Record<keyof Meta, 'boolean' | 'number' | 'string'> = {
  file: 'string',
  lineNumbers: 'boolean',
  lineNumbersOffset: 'number',
  contentBefore: 'boolean',
  contentAfter: 'boolean',
  contentHash: 'string',
}

const isMetaKey = (key: string): key is keyof Meta =>
  Object.hasOwn(metaTypes, key)

export default function parseMeta(input: string | undefined): Meta {
  if (!input) {
    return {}
  }

  let meta: unknown

  try {
    meta = json5.parse(input)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)

    throw new Error(
      `Code block options are not a valid JSON5 object: ${input} (${reason})`,
      { cause: error },
    )
  }

  if (typeof meta !== 'object' || meta === null || Array.isArray(meta)) {
    throw new Error(`Code block options must be a JSON5 object: ${input}`)
  }

  for (const [key, value] of Object.entries(meta)) {
    if (!isMetaKey(key)) {
      throw new Error(
        `Unknown code block option '${key}'. Use one of: ${Object.keys(metaTypes).join(', ')}.`,
      )
    }

    if (typeof value !== metaTypes[key]) {
      throw new TypeError(
        `Code block option '${key}' must be a ${metaTypes[key]}, but got: ${json5.stringify(value)}`,
      )
    }
  }

  return meta
}
