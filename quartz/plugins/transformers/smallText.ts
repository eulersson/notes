import { QuartzTransformerPlugin } from "../types"
import { Element, ElementContent, Root, Text } from "hast"
import { toString } from "hast-util-to-string"

// Renders `,,small text,,` as `<small>small text</small>`, and `;;a gloss;;`, the word-by-word
// reading of a Tibetan line, as `<small class="gloss">a gloss</small>`. Mirrors the
// obsidian-small-text plugin, which does the same in Obsidian's reading view.

export const SMALL = ",,"
export const GLOSS = ";;"

/** Both are one character, twice. */
type Delimiter = typeof SMALL | typeof GLOSS

const DELIMITERS: readonly Delimiter[] = [SMALL, GLOSS]

// Stands in for anything that is not plain text (inline code, a link, bold
// text…) when scanning, so a span can wrap it but never find a delimiter inside it.
const PLACEHOLDER = "￼"

const SKIPPED_TAGS = new Set(["code", "pre", "kbd", "script", "style", "svg", "math"])

interface Span {
  /** Offset of the opening delimiter. */
  from: number
  /** Offset just past the closing delimiter. */
  to: number
}

interface TextPosition {
  index: number
  offset: number
}

interface TextRun {
  index: number
  /** Offsets of the node's text within its parent's flattened text. */
  start: number
  end: number
}

export const SmallText: QuartzTransformerPlugin = () => {
  return {
    name: "SmallText",
    htmlPlugins() {
      return [() => (tree: Root) => wrapSmallText(tree)]
    },
  }
}

export function wrapSmallText(node: Root | Element) {
  if (node.type === "element" && isSkipped(node)) return
  const text = toString(node)
  const delimiters = DELIMITERS.filter((delimiter) => text.includes(delimiter))
  if (delimiters.length === 0) return

  for (const delimiter of delimiters) wrapSpans(node.children as ElementContent[], delimiter)

  // Also visits the new <small> elements, which may hold spans nested in bold text and the like.
  for (const child of node.children) {
    if (child.type === "element") wrapSmallText(child)
  }
}

function isSkipped(element: Element): boolean {
  const className = element.properties?.className
  return (
    SKIPPED_TAGS.has(element.tagName) ||
    (Array.isArray(className) && className.some((name) => String(name).startsWith("katex")))
  )
}

/**
 * Find every span of `text` between two of these delimiters, like `,,small text,,`.
 *
 * Like `**bold**`, the opening delimiter must be followed by something other than
 * whitespace or its own character, so `a ,, b` and `,,,` stay literal. The closing one may
 * follow a space, as in `,,text ,,`, unless it could open a span itself.
 * Spans never cross a line break and do not nest.
 */
export function findSpans(text: string, delimiter: Delimiter): Span[] {
  const spans: Span[] = []
  let open = text.indexOf(delimiter)

  while (open !== -1) {
    const close = canOpen(text, open, delimiter)
      ? findClose(text, open + delimiter.length, delimiter)
      : -1
    if (close === -1) {
      open = text.indexOf(delimiter, open + 1)
    } else {
      spans.push({ from: open, to: close + delimiter.length })
      open = text.indexOf(delimiter, close + delimiter.length)
    }
  }

  return spans
}

function canOpen(text: string, at: number, delimiter: Delimiter): boolean {
  const char = delimiter.charAt(0)
  const after = text.charAt(at + delimiter.length)
  return text.charAt(at - 1) !== char && after !== "" && after !== char && !/\s/.test(after)
}

/** Offset of the delimiter closing a span whose content starts at `from`, or -1. */
function findClose(text: string, from: number, delimiter: Delimiter): number {
  const lineEnd = text.indexOf("\n", from)
  const limit = lineEnd === -1 ? text.length : lineEnd

  // Content is at least one character long.
  let at = text.indexOf(delimiter, from + 1)
  while (at !== -1 && at + delimiter.length <= limit) {
    if (canClose(text, at, delimiter)) return at
    at = text.indexOf(delimiter, at + 1)
  }

  return -1
}

/**
 * A closing delimiter follows the content directly, or follows whitespace when
 * whitespace, its own character or the line's end comes right after it: `,,a ,,b,,` stays
 * one span, since its middle `,,` could open one.
 */
function canClose(text: string, at: number, delimiter: Delimiter): boolean {
  const before = text.charAt(at - 1)
  if (before === delimiter.charAt(0)) return false
  return !/\s/.test(before) || !canOpen(text, at, delimiter)
}

/** Wrap the spans formed by a parent's own children, so a span can reach across `**bold**` or a link. */
function wrapSpans(children: ElementContent[], delimiter: Delimiter) {
  const runs: TextRun[] = []
  let flat = ""

  children.forEach((child, index) => {
    if (child.type === "text") {
      runs.push({ index, start: flat.length, end: flat.length + child.value.length })
      flat += child.value
    } else if (child.type === "element") {
      flat += child.tagName === "br" ? "\n" : PLACEHOLDER
    }
  })

  // Later spans first: splicing them out leaves the indices and offsets
  // recorded for earlier spans untouched.
  for (const span of findSpans(flat, delimiter).reverse()) {
    const open = locate(runs, span.from, delimiter)
    const close = locate(runs, span.to - delimiter.length, delimiter)
    if (open && close) wrap(children, open, close, delimiter)
  }
}

/** Position of the delimiter at `offset`, unless it straddles two text nodes. */
function locate(runs: TextRun[], offset: number, delimiter: Delimiter): TextPosition | undefined {
  const run = runs.find((r) => r.start <= offset && offset + delimiter.length <= r.end)
  return run && { index: run.index, offset: offset - run.start }
}

function wrap(
  children: ElementContent[],
  open: TextPosition,
  close: TextPosition,
  delimiter: Delimiter,
) {
  const openText = (children[open.index] as Text).value
  const closeText = (children[close.index] as Text).value
  const contentStart = open.offset + delimiter.length

  const content =
    open.index === close.index
      ? [text(openText.slice(contentStart, close.offset))]
      : [
          text(openText.slice(contentStart)),
          ...children.slice(open.index + 1, close.index),
          text(closeText.slice(0, close.offset)),
        ]

  const small: Element = {
    type: "element",
    tagName: "small",
    properties: delimiter === GLOSS ? { className: ["gloss"] } : {},
    children: content.filter(isNotEmpty),
  }

  children.splice(
    open.index,
    close.index - open.index + 1,
    ...[
      text(openText.slice(0, open.offset)),
      small,
      text(closeText.slice(close.offset + delimiter.length)),
    ].filter(isNotEmpty),
  )
}

function text(value: string): Text {
  return { type: "text", value }
}

function isNotEmpty(node: ElementContent): boolean {
  return node.type !== "text" || node.value !== ""
}
