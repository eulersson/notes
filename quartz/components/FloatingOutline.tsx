import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import type { TocEntry } from "@quartz-community/table-of-contents"
import style from "./styles/floatingOutline.scss"

// @ts-ignore
import script from "./scripts/floatingOutline.inline"
import { i18n } from "../i18n"
import { classNames } from "../util/lang"

// The note's headings behind a button in the bottom right corner, below desktop width. There the
// right sidebar drops under the article, and the table of contents with it: a phone hides it, a
// tablet shows it at the end of the page, out of reach while reading. The entries are the ones
// the table-of-contents transformer collects for the desktop sidebar, so a note without them (or
// with `enableToc: false`) shows no button.
let numOutlines = 0
export default (() => {
  const FloatingOutline: QuartzComponent = ({
    fileData,
    displayClass,
    cfg,
  }: QuartzComponentProps) => {
    const toc = fileData.toc as TocEntry[] | undefined
    if (!toc || toc.length === 0) return null

    const title = i18n(cfg.locale).components.tableOfContents.title
    const id = `floating-outline-${numOutlines++}`
    return (
      <div class={classNames(displayClass, "floating-outline")}>
        <nav id={id} class="floating-outline-sheet" aria-label={title}>
          <h3>{title}</h3>
          <ul>
            {toc.map((entry) => (
              <li class={`depth-${entry.depth}`}>
                <a href={`#${entry.slug}`} data-slug={entry.slug}>
                  {entry.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button
          type="button"
          class="floating-outline-button"
          aria-controls={id}
          aria-expanded={false}
          aria-label={title}
          title={title}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 6h.01M3 12h.01M3 18h.01M8 6h13M8 12h13M8 18h13" />
          </svg>
        </button>
      </div>
    )
  }

  FloatingOutline.css = style
  FloatingOutline.afterDOMLoaded = script
  return FloatingOutline
}) satisfies QuartzComponentConstructor
