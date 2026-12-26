import test, { describe } from "node:test"
import assert from "node:assert"
import { unified } from "unified"
import remarkParse from "remark-parse"
import remarkBreaks from "remark-breaks"
import remarkRehype from "remark-rehype"
import { toHtml } from "hast-util-to-html"
import { Root } from "hast"
import { GLOSS, SMALL, findSpans, wrapSmallText } from "./smallText"

function render(markdown: string): string {
  const processor = unified().use(remarkParse).use(remarkBreaks).use(remarkRehype)
  const tree = processor.runSync(processor.parse(markdown)) as Root
  wrapSmallText(tree)
  return toHtml(tree)
}

function spans(text: string, delimiter: typeof SMALL | typeof GLOSS = SMALL): string[] {
  return findSpans(text, delimiter).map(({ from, to }) => text.slice(from, to))
}

describe("findSpans", () => {
  test("delimiters must hug their content", () => {
    assert.deepStrictEqual(spans("a ,,small,, b"), [",,small,,"])
    assert.deepStrictEqual(spans(",,two words,, and ,,more,,"), [",,two words,,", ",,more,,"])
    assert.deepStrictEqual(spans("a ,, b ,, c"), [])
    assert.deepStrictEqual(spans("trailing ,,"), [])
  })

  test("the closing delimiter may follow a space", () => {
    assert.deepStrictEqual(spans(",,mother ,,"), [",,mother ,,"])
    assert.deepStrictEqual(spans(",,a ,, b"), [",,a ,,"])
    assert.deepStrictEqual(spans(",,a ,, ,,b ,,"), [",,a ,,", ",,b ,,"])
    assert.deepStrictEqual(spans(",,a ,,\nb"), [",,a ,,"])
    // A `,,` that could open a span does not close one.
    assert.deepStrictEqual(spans(",,a ,,b,,"), [",,a ,,b,,"])
    assert.deepStrictEqual(spans(",,a ,,b"), [])
  })

  test("extra commas stay literal", () => {
    assert.deepStrictEqual(spans(",,,x,,"), [])
    assert.deepStrictEqual(spans(",,,,"), [])
    assert.deepStrictEqual(spans(",,text,,, then"), [",,text,,"])
  })

  test("spans stay on one line", () => {
    assert.deepStrictEqual(spans(",,a\nb,,"), [])
  })

  test("a gloss follows the same rules, with semicolons", () => {
    assert.deepStrictEqual(spans(";;heap* torma OBL;;", GLOSS), [";;heap* torma OBL;;"])
    assert.deepStrictEqual(spans(";;a, b; c;;", GLOSS), [";;a, b; c;;"])
    assert.deepStrictEqual(spans(";;one ,,two,, three;;", GLOSS), [";;one ,,two,, three;;"])
    assert.deepStrictEqual(spans("x) a ;;", GLOSS), [])
    assert.deepStrictEqual(spans(";;;x;;", GLOSS), [])
  })
})

describe("SmallText", () => {
  test("wraps plain text", () => {
    assert.strictEqual(render("a ,,small,, b"), "<p>a <small>small</small> b</p>")
  })

  test("keeps a space before the closing delimiter", () => {
    assert.strictEqual(
      render(",,ཡབ། father ཡུམ། mother ,,"),
      "<p><small>ཡབ། father ཡུམ། mother </small></p>",
    )
  })

  test("wraps across inline formatting", () => {
    assert.strictEqual(
      render(",,a **b** c,, and ,,d *e* f,,"),
      "<p><small>a <strong>b</strong> c</small> and <small>d <em>e</em> f</small></p>",
    )
    assert.strictEqual(render("**,,b,,**"), "<p><strong><small>b</small></strong></p>")
    assert.strictEqual(render("[,,link,,](x)"), '<p><a href="x"><small>link</small></a></p>')
  })

  test("wraps a gloss, alone or with small text", () => {
    assert.strictEqual(
      render("བདག་ནི། །\n;;1sg TOP;;\nI"),
      '<p>བདག་ནི། །<br>\n<small class="gloss">1sg TOP</small><br>\nI</p>',
    )
    assert.strictEqual(
      render(";;a ,,b,, c;; and ,,d ;;e;; f,,"),
      '<p><small class="gloss">a <small>b</small> c</small> and <small>d <small class="gloss">e</small> f</small></p>',
    )
  })

  test("leaves code alone", () => {
    assert.strictEqual(
      render(",,see `,,x,,`,, z"),
      "<p><small>see <code>,,x,,</code></small> z</p>",
    )
    assert.strictEqual(render("```\n,,no,,\n```"), "<pre><code>,,no,,\n</code></pre>")
  })

  test("does not cross line breaks", () => {
    assert.strictEqual(render(",,a\nb,,"), "<p>,,a<br>\nb,,</p>")
  })
})
