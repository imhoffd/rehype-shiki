import type { Element } from 'hast'

const LANGUAGE_CLASS_PREFIX = 'language-'
const DIFF_SUFFIX = '-diff'

/**
 * Get the language from `data-language` or the class of a code element.
 */
const getLanguage = ({ properties }: Element): string | undefined => {
  const { className, dataLanguage } = properties

  if (typeof dataLanguage === 'string') {
    return dataLanguage
  }

  return (Array.isArray(className) ? className : [])
    .map(String)
    .find((cls) => cls.startsWith(LANGUAGE_CLASS_PREFIX))
    ?.slice(LANGUAGE_CLASS_PREFIX.length)
    .toLowerCase()
}

export interface Language {
  lang?: string
  diff: boolean
}

export default function parseLanguage(code: Element): Language {
  const lang = getLanguage(code)

  return lang?.endsWith(DIFF_SUFFIX)
    ? { lang: lang.slice(0, -DIFF_SUFFIX.length), diff: true }
    : { lang: lang === '' ? undefined : lang, diff: false }
}
