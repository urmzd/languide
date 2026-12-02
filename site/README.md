# Languide website

The website at [languide.urmzd.com](https://languide.urmzd.com), built with Astro and Starlight. Every page comes from the repository's own sources. Do not write content here.

| Page | Source |
|------|--------|
| Shelf | `languages/<slug>/guide.json` |
| A guide's path | `paths/<slug>/README.md` and `paths/<slug>/path.tsv` |
| A chapter | `languages/<slug>/chapters/*.md` |
| A figure | `languages/<slug>/figures/*.svg` |

`scripts/sync-content.mjs` writes the pages. `src/lib/rehype-languide.mjs` then marks each chapter's HTML:

- Text in the target script gets a `lang` attribute, and `dir="rtl"` for Arabic script. Screen readers switch voice, and the stylesheet sizes each script.
- Tables under a `Practice` heading start with the answer column covered. The reader uncovers one answer at a time. Without JavaScript the answers stay visible.
- A figure with a `-dark.svg` file beside it is shown in the matching theme.

## Shared appearance

The website follows the [urmzd.com](https://urmzd.com/) appearance, the same as [openlearn.urmzd.com](https://openlearn.urmzd.com/). Change a value in urmzd.com first, then copy it to both sites.

| Part | Source in urmzd.com | Here |
| --- | --- | --- |
| Palette: neutral surfaces, green accent, gold highlight | `src/styles/global.css` | `src/styles/custom.css` |
| Instrument Sans and IBM Plex Mono | `docs-site/public/brand/` | `public/fonts/`, `src/styles/fonts.css` |
| Logo mark and favicon | `docs-site/public/brand/` | `src/assets/logo-mark.svg`, `public/favicon.svg` |
| Header controls and Lucide icons | `docs-site/public/` | `src/components/SocialIcons.astro`, `src/components/ThemeSelect.astro` |

`scripts/build-figures.mjs` in the repository root uses the same palette for the figures.

### Where this site differs, and why

Instrument Sans has Latin letters only, and it lacks some letters that the guides teach.

| Text | Face | Reason |
|------|------|--------|
| Cyrillic, Arabic script, Japanese, Chinese | Noto Sans, Noto Sans Arabic, Noto Sans JP, Noto Sans SC | Instrument Sans has no glyphs for these scripts |
| Pinyin and Arabic transliteration | Noto Sans, for the whole word | Instrument Sans has no ǐ, ǒ, ǔ, ḥ, ṣ, ṭ, ḍ, ʿ or ʾ. A word in two faces reads badly |

A guide turns the second rule on with `"romanization": "noto"` in its `guide.json`. All other text, and all interface text, stays in Instrument Sans. See the [asset credits and licenses](public/brand/CREDITS.txt).

## Develop

Use Node.js 24 and pnpm 11.6.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

## Build and preview

```bash
pnpm test
pnpm build
pnpm preview --host 127.0.0.1
```

Use the production preview to test the search index. Set `LANGUIDE_SITE_URL` to the deployment's public URL when it is not `https://languide.urmzd.com`.

## Hosting

GitHub Pages serves the site. The Pages workflow builds every pull request and deploys `main`. The DNS record for `languide.urmzd.com` is in the `pages_sites` variable of the urmzd/infra repository.
