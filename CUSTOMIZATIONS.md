# Customizations

This site is Quartz 5 with a layer of custom code on top.
The custom code is compiled together with Quartz, like in Quartz 4: there are no separate plugin repositories.

## Branches

| Branch   | What it holds                                                             |
| -------- | ------------------------------------------------------------------------- |
| `v5`     | Upstream Quartz (`upstream/v5`), untouched                                |
| `custom` | `v5` plus the customizations below, no notes                              |
| `main`   | `custom` plus `content/`; Cloudflare Pages deploys it (see DEPLOYMENT.md) |
| `v4`     | Upstream Quartz 4, kept for history                                       |

## Making a change

Every change to the code, styles, config or these docs is committed on `custom`, never on `main`.
`main` gets code only by merging `custom`; its own commits are the exporter's, under `content/`.
That keeps all the customizations in one branch, which an upgrade merges `v5` into.

`custom` has no notes, so edit and preview while `main` is checked out, then carry the edits over before committing:

```sh
git checkout main && git pull
npx quartz build --serve       # edit, and look at the site with the notes
npx tsc --noEmit && npm test
git checkout custom            # the uncommitted edits come along; content/ leaves the working tree
git add <the changed files> && git commit
git push origin custom
git checkout main && git pull && git merge custom
git push origin main
```

`git checkout custom` carries the edits over because the two branches hold the same files outside `content/`.
It refuses if an edit touches a file that differs between them: then merge `custom` into `main` first.

Once `main` is merged, this lists what differs between the two outside `content/`, and prints nothing:

```sh
git diff --stat custom main -- . ':!content'
```

## Upgrading Quartz

```sh
git fetch upstream
git checkout v5 && git merge --ff-only upstream/v5 && git push origin v5
git checkout custom && git merge v5
npm install
npx tsc --noEmit && npm test
git push origin custom
git checkout main && git pull && git merge custom
npx quartz build --serve   # look at the site with the notes
git push origin main
```

Merge rather than running `npx quartz upgrade`, which pulls upstream into whatever branch is checked out.

When upstream bumps dependencies, `package.json` and `package-lock.json` conflict.
Take upstream's versions and add the custom dependencies back:

```sh
git checkout --theirs package.json package-lock.json
npm install @ffmpeg-installer/ffmpeg hast-util-to-string mdast-util-to-hast
npm install --save-dev remark-breaks
git add package.json package-lock.json
```

## Where things live

| Customization                                                         | Where                                                                                              |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Site settings, Quartz plugins and their layout                        | `quartz.config.yaml`                                                                               |
| Custom plugins added to the build, "Recent" sidebar                   | `quartz.ts`                                                                                        |
| Transformers (captions, small text, Tibetan, lightbox, video, blocks) | `quartz/plugins/transformers/`                                                                     |
| Small text, `,,like this,,`, and glosses, `;;like this;;`             | `quartz/plugins/transformers/smallText.ts`; in the vault, the `obsidian-small-text` plugin         |
| Image widths and floats from layout words in the alias                | `quartz/plugins/transformers/imageCaptions.ts`; in the vault, the `Images.css` snippet             |
| Images on adjacent lines in one row                                   | `quartz/plugins/transformers/imageCaptions.ts`; in the vault, Minimal Settings' "Image grids"      |
| Video posters                                                         | `quartz/plugins/emitters/videoPosters.ts`, `quartz/util/video.ts`, cached in `posters/`            |
| Social preview images (Tokyo Night colors, Tibetan text)              | `quartz/plugins/emitters/ogImages.ts`, `quartz/static/ddc_uchen.ttf`                               |
| Site icon and favicon (snow peak under a crescent moon)               | `quartz/static/icon.png`, drawn from `quartz/static/icon.svg`                                      |
| "Recent" sidebar                                                      | `quartz/components/RecentNotes.tsx`, `styles/recentNotes.scss`, `scripts/recentNotes.inline.ts`    |
| ` ```recent-notes ` blocks                                            | `quartz/plugins/transformers/recentNotes.ts`, rendered by `quartz/components/renderRecentNotes.ts` |
| URLs without dashes or quotes                                         | `quartz/util/path.ts`, `quartz/util/ctx.ts`                                                        |
| Transcluding sections of the same note                                | `quartz/components/renderPage.tsx`                                                                 |
| `.html` attachments served as pages                                   | `quartz/plugins/emitters/assets.ts`                                                                |
| Google Analytics consent mode                                         | `quartz/plugins/emitters/componentResources.ts`                                                    |
| Styles: Tibetan font, highlights, text size, list spacing, drawer     | `quartz/styles/custom.scss`, `quartz/styles/tibetan.scss`                                          |
| Phone top bar: smaller site title, no reader mode                     | `quartz/styles/custom.scss`                                                                        |
| Outline button below desktop width, where the TOC is not beside notes | `quartz/components/NoteOutline.tsx`, its `styles/` and `scripts/`, added in `quartz.ts`            |
| Tokyo Night colors, matched to the Obsidian vault's Style Settings    | theme colors in `quartz.config.yaml`, the rest in `quartz/styles/custom.scss`                      |

Quartz's own components (Explorer, Search, Graph, …) are npm plugins now.
Their source is no longer in this repository, so they are adjusted through options in `quartz.config.yaml` and CSS in `custom.scss`.
`custom.scss` is not in Quartz's CSS layer, so its rules win over the plugins' rules whatever their specificity.

## What to check after an upgrade

- `npx tsx --test quartz/util/path.test.ts`: the URL rules wrap functions that `quartz/util/path.ts` re-exports from `@quartz-community/utils`.
- `quartz.ts` places the custom transformers next to ObsidianFlavoredMarkdown, Description, Latex and Assets by name, and stops the build if one of them is missing.
- Captions under embedded videos (`![[clip.mp4|caption]]`): `MediaCaptions` reads the `wikilink` nodes of ObsidianFlavoredMarkdown.
- Video posters, e.g. on "Jhong Caves", also when reached by a click from a note in a folder: `VideoPosters` makes the images, `VideoEmbed` gives each `<video>` its `poster` and `preload="none"`, and `normalizeRelativeURLs` in `quartz/util/path.ts` rebases `poster` on page changes (a test in `path.test.ts` covers it).
- Image layout words (`![[photo.jpg|Caption|right|35%]]`): `ImageCaptions` reads them from the alt text that ObsidianFlavoredMarkdown gives the image, everything in the alias but a final pixel size.
- Images on adjacent lines or on one line, e.g. in "Tibetan Speaking Exercise — Longchenpa's Biography + English", in one row, on a phone too: `ImageCaptions` makes the row from a paragraph that holds only images.
- Social preview images, e.g. `public/tibetan-language/diary/2026-11-og-image.webp`: `quartz.ts` puts `OgImages` in the og-image plugin's place, keeping that plugin's `<meta>` tags.
  `OgImages` keeps the plugin's emitter name, `CustomOgImages`, which `quartz/components/Head.tsx` looks for to leave out its default image tags.
- Breadcrumbs on notes whose names contain dashes or quotes, e.g. "Thought — Buddha Nature and Jesus".
- On a phone: the Explorer drawer, with "Recent" docked at its bottom.
- The outline of a note with headings, e.g. "English Class 006": on a phone an icon at the end of the top bar, after dark mode, where reader mode is hidden; on a tablet a round button in the bottom right corner.
  `NoteOutline` lists the headings that the table-of-contents plugin's transformer stores in `fileData.toc`, and sits at the end of the left sidebar, after the Explorer, which the explorer plugin's `order: -1` moves to the front of the phone's top bar.
- Space between list items, the same as between paragraphs, e.g. in "English Class 006", while the ` ```toc ` block in "My Buddhist Daily Practice" stays tight.

Avoid en/em dashes and quotes in folder names.
Folder pages and breadcrumbs work out folder paths with Quartz's stock rules, which keep those characters, so such a folder would not list its notes.
