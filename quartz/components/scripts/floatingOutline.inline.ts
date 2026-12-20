// Opens and closes the outline sheet. Choosing a heading, tapping anywhere outside the sheet or
// pressing Escape closes it. On opening, the section being read is marked and scrolled into
// view inside the sheet.

// The section being read: the last heading above the upper third of the screen.
function currentLink(outline: HTMLElement): HTMLAnchorElement | undefined {
  const line = window.innerHeight / 3
  let current: HTMLAnchorElement | undefined
  for (const link of outline.querySelectorAll<HTMLAnchorElement>("a[data-slug]")) {
    const heading = document.getElementById(link.dataset.slug!)
    if (heading && heading.getBoundingClientRect().top <= line) current = link
  }
  return current
}

function setOpen(outline: HTMLElement, open: boolean) {
  outline.classList.toggle("open", open)
  outline.querySelector(".floating-outline-button")?.setAttribute("aria-expanded", String(open))
  if (!open) return

  const sheet = outline.querySelector<HTMLElement>(".floating-outline-sheet")
  const current = currentLink(outline)
  for (const link of outline.querySelectorAll("a.current")) link.classList.remove("current")
  if (!sheet || !current) return
  current.classList.add("current")
  // the sheet is the links' offset parent; centered, as far as the sheet can scroll
  sheet.scrollTop = current.offsetTop - (sheet.clientHeight - current.offsetHeight) / 2
}

document.addEventListener("nav", () => {
  for (const outline of document.querySelectorAll<HTMLElement>(".floating-outline")) {
    const button = outline.querySelector(".floating-outline-button")
    if (!button) continue

    const toggle = () => setOpen(outline, !outline.classList.contains("open"))
    const close = () => setOpen(outline, false)
    const closeOutside = (event: MouseEvent) => {
      if (!outline.contains(event.target as Node)) close()
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    const links = outline.querySelectorAll("a[data-slug]")

    button.addEventListener("click", toggle)
    links.forEach((link) => link.addEventListener("click", close))
    document.addEventListener("click", closeOutside)
    document.addEventListener("keydown", closeOnEscape)
    window.addCleanup(() => {
      button.removeEventListener("click", toggle)
      links.forEach((link) => link.removeEventListener("click", close))
      document.removeEventListener("click", closeOutside)
      document.removeEventListener("keydown", closeOnEscape)
    })
  }
})
