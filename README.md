<p align="center">
  <h1 align="center">Languide</h1>
  <p align="center">
    Communication-focused language guides built from markdown
    <br /><br />
    <a href="https://github.com/urmzd/languide/releases">Download</a>
    &middot;
    <a href="https://github.com/urmzd/languide/issues">Report Bug</a>
    &middot;
    <a href="https://languide.urmzd.com">Read Online</a>
  </p>
</p>

<p align="center">
  <a href="https://github.com/urmzd/languide/actions/workflows/cd.yml"><img src="https://github.com/urmzd/languide/actions/workflows/cd.yml/badge.svg" alt="CI"></a>
  &nbsp;
  <a href="LICENSE"><img src="https://img.shields.io/github/license/urmzd/languide" alt="License"></a>
</p>

<table align="center">
  <tr>
    <td align="center">
      <img src="showcase/japanese-phrases.png" alt="Japanese pattern phrases" width="420" />
      <br />
      <sub><b>Japanese</b> — pattern phrases with romaji</sub>
    </td>
    <td align="center">
      <img src="showcase/spanish-phrases.png" alt="Spanish pattern templates" width="420" />
      <br />
      <sub><b>Spanish</b> — reusable phrase templates</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="showcase/tajik-phrases.png" alt="Tajik phrases in Cyrillic and Persian script" width="420" />
      <br />
      <sub><b>Tajik and Persian</b> — one phrase, two scripts</sub>
    </td>
    <td align="center">
      <img src="showcase/arabic-phrases.png" alt="Arabic pattern templates" width="420" />
      <br />
      <sub><b>Arabic</b> — right-to-left patterns with transliteration</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="showcase/mandarin-phrases.png" alt="Mandarin survival characters" width="420" />
      <br />
      <sub><b>Mandarin</b> — survival characters with pinyin</sub>
    </td>
    <td align="center">
      <img src="showcase/russian-phrases.png" alt="Russian pattern templates" width="420" />
      <br />
      <sub><b>Russian</b> — patterns that name the case of each slot</sub>
    </td>
  </tr>
</table>

## Languages

| Guide | Script | Varieties |
|-------|--------|-----------|
| Arabic | Arabic | Modern Standard Arabic, with Levantine for everyday speech |
| French | Latin | France and Quebec |
| Japanese | Kana and kanji | Standard Japanese, with Kansai notes |
| Mandarin | Simplified characters with pinyin | Mainland Putonghua, with Taiwan notes |
| Russian | Cyrillic | Standard Russian |
| Spanish | Latin | Spain and Latin America |
| Tajik and Persian | Cyrillic and Perso-Arabic, side by side | Tajik, with Iranian Persian and Dari notes |

Each guide has a staged path in [`paths/`](paths/) sized for 30-minute sessions. Read the guides and follow the paths at [languide.urmzd.com](https://languide.urmzd.com), or download a PDF from [releases](https://github.com/urmzd/languide/releases/latest).

## Features

- **Scenario-based phrases** — greetings, restaurants, hotels, shopping, transport, emergencies, work
- **Pattern templates** with `[bracket]` slots for customizable phrases
- **Politeness tiers** — casual, polite, and very polite variants
- **Tables** for all phrase collections (no inline lists)
- **Practice tables** at the end of each chapter, for recall from memory
- **Figures** where a picture teaches: signs as they look, tone contours, how letters join, how scripts differ
- **Website** with one page for each chapter, the staged path, search, and answers that stay covered until you check
- **PDF generation** via a single shell script with Pandoc + XeLaTeX
- **Multi-language** workspace under `languages/<slug>/`

## Prerequisites

- [Pandoc](https://pandoc.org/) and a LaTeX engine (`xelatex` recommended)
- `rsvg-convert` (librsvg), which Pandoc uses to place the figures
- Bash 4 or later
- CJK font for Japanese and Mandarin (e.g., Noto Sans CJK)
- Arabic-script font for Arabic and Tajik (e.g., Noto Naskh Arabic)
- DejaVu or Liberation fonts for Russian and Tajik Cyrillic

## Quick Start

```bash
./scripts/build-guide.sh                     # build all guides
./scripts/build-guide.sh japanese            # build a single guide
./scripts/build-guide.sh --discover          # list available languages
```

## Usage

### Adding a New Language

The easiest way is with [Claude Code](https://github.com/anthropics/claude-code):

```bash
claude "/create-language french"
```

This generates all 12 chapters following the system prompt, validates against the quality checklist, and reports phrase counts.

To add one manually:

1. Create `languages/<slug>/chapters/` with numbered chapters following the structure below
2. Use `agents/system-prompt.md` as the generation prompt
3. Verify against `agents/checklist.md`
4. Add a path under `paths/<slug>/`
5. Add `languages/<slug>/guide.json` and a row in the Languages table above. A site test fails when they differ
6. Run `./scripts/build-guide.sh <slug>` to produce `outputs/<slug>-guide.pdf`

### Website

The website in [`site/`](site/) builds from the same chapters and paths. See [`site/README.md`](site/README.md).

```bash
cd site
pnpm install --frozen-lockfile
pnpm dev
```

### Figures

A figure is data, not a drawing. Each guide lists its figures in `languages/<slug>/figures/figures.json`, with the phrases copied from its chapters. One script draws them, each for a light and a dark surface:

```bash
node scripts/build-figures.mjs            # every guide
node scripts/build-figures.mjs mandarin   # one guide
```

The script needs `rsvg-convert`, `hb-shape` (HarfBuzz) and `fc-query` (fontconfig). It downloads its fonts once into `.cache/fonts`. Commit the SVG files it writes. A chapter shows a figure with `![what the figure shows](../figures/<name>.svg)`.

| Type | Shows | Used in |
|------|-------|---------|
| `signs` | Six words as sign plates, with meaning and reading | Every guide |
| `tones` | Pitch contours on a scale from 1 to 5 | Mandarin, Japanese |
| `segments` | One sentence with parts marked: by script, stress or sound | Japanese, French, Russian, Spanish, Tajik |
| `lookalikes` | Letters that look like Latin letters, with their sounds | Russian |
| `joining` | One Arabic-script word with its joined groups | Arabic |
| `two-scripts` | The same words in two scripts | Tajik and Persian |
| `word-order` | A sentence as word boxes with their roles | Every guide |
| `tiers` | One meaning at three politeness levels | Most guides |
| `dialogue` | A short exchange, turn by turn | Scenario and work chapters |
| `route` | A walk on a street grid with its phrases | Every guide |

### CLI Reference

```
./scripts/build-guide.sh [options] [LANGUAGE...]

Options:
  --languages-dir DIR   Directory containing language folders (default: languages)
  --output-dir DIR      Output directory for PDFs (default: outputs)
  --skip-font-check     Skip font detection
  --continue-on-error   Keep going if a language fails
  --manifest FILE       Write build manifest JSON to FILE
  --discover            List available languages and exit
```

### Fonts

Japanese and Mandarin need CJK fonts. Arabic and Tajik need an Arabic-script font. Russian and Tajik need a text font with Cyrillic. If glyphs are missing:

```bash
# macOS
brew install --cask font-noto-sans-cjk font-noto-serif-cjk font-noto-naskh-arabic font-dejavu

# Debian/Ubuntu
sudo apt-get install fonts-noto-cjk fonts-noto-core fonts-dejavu librsvg2-bin
```

Arabic-script text is set right to left by the `scripts/rtl.lua` Pandoc filter, which the build applies to the Arabic and Tajik guides.

## Repository Layout

```
languages/<slug>/chapters/   Numbered markdown chapters (00-cover.md … 11-work-and-business.md)
languages/<slug>/guide.json  Title, script and varieties, as the website shows them
languages/<slug>/figures/    figures.json and the SVG figures drawn from it
languages/<slug>/spec.md     Content specification for that language
agents/                      System prompt and quality checklist
skills/                      Claude Code skills for automating guide creation
scripts/build-guide.sh       Shell script for assembling chapters into PDFs
scripts/build-figures.mjs    Draws each guide's figures, light and dark
site/                        The website: Astro and Starlight, built from the sources above
scripts/rtl.lua              Pandoc filter that sets Arabic-script text right to left
scripts/tables.lua           Pandoc filter that sizes table columns from their content
paths/<slug>/                Staged learning path for each guide
templates/                   LaTeX template for PDF styling
outputs/                     Built PDFs (gitignored)
```

### Chapter Structure

Each guide contains 12 chapters:

| Chapter | File | Content |
|---------|------|---------|
| Cover | `00-cover.md` | Introduction, usage notes, guide overview |
| Core Phrases | `01-core-phrases.md` | Pattern templates, greetings, emergencies, daily interactions |
| Language Foundations | `02-language-foundations.md` | Grammar, particles, sentence patterns |
| Pronunciation | `03-pronunciation.md` | Vowels, consonants, special sounds |
| Writing Systems | `04-writing-systems.md` | Scripts and characters, survival reading |
| Directions & Navigation | `05-directions-navigation.md` | Asking directions, landmarks |
| Transportation | `06-transportation.md` | Trains, buses, taxis, airports |
| Restaurants | `07-restaurants.md` | Ordering, dietary needs, payment |
| Shopping | `08-shopping.md` | Sizes, trying on, payment, returns |
| Hotels | `09-hotels.md` | Check-in/out, requests, problems |
| Cultural Guide | `10-cultural-guide.md` | Regional differences, etiquette |
| Work and Business | `11-work-and-business.md` | Introductions and roles, meetings, email, calls, office vocabulary |

### Conventions

- **Tables** for all phrase collections — 4-column format: `English | Target Language | Transliteration | Notes`
- **Pattern phrases** with `[brackets]` for customizable slots
- **Politeness tiers**: Casual / Polite / Very Polite
- **50+ phrases** per scenario chapter, **30+** for directions and emergencies, **70+** for work and business
- **Practice**: a ten-row `Prompt | Answer` table at the end of each chapter
- **No tourism tips** — focus on how to communicate, not what to see

## Agent Skill

This repo's conventions are available as portable agent skills in [`skills/`](skills/).

| Resource | Purpose |
|----------|---------|
| `agents/system-prompt.md` | Prompt for generating new language guides |
| `agents/checklist.md` | Quality checklist for guide content |
| `skills/create-language/SKILL.md` | Claude Code skill that automates guide creation |
| `AGENTS.md` | Agent conventions and project context |

## License

[Apache-2.0](LICENSE)
