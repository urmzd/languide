#!/usr/bin/env node
// build-figures.mjs: draw each guide's figures from languages/<slug>/figures/figures.json.
//
// Every figure is written twice, for a light surface (name.svg) and a dark one
// (name-dark.svg). Chapters reference the light file, so GitHub and the PDF show
// it; the website swaps in the dark file with the theme. Text is converted to
// outlines, so a figure looks the same on every machine and needs no web font.
//
// The SVG files are committed. Run this script after you change a figures.json:
//
//   node scripts/build-figures.mjs            # every guide
//   node scripts/build-figures.mjs mandarin   # one guide
//
// Needs rsvg-convert (librsvg), hb-shape (harfbuzz) and fc-query (fontconfig).
// The fonts download once into .cache/fonts from the Google Fonts repository.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.cache');
const FONT_DIR = path.join(CACHE, 'fonts');
const FONT_BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl';
const FONTS = {
	'Instrument Sans': { file: 'InstrumentSans.ttf', url: 'instrumentsans/InstrumentSans%5Bwdth,wght%5D.ttf' },
	'Noto Sans': { file: 'NotoSans.ttf', url: 'notosans/NotoSans%5Bwdth,wght%5D.ttf' },
	'Noto Sans Arabic': { file: 'NotoSansArabic.ttf', url: 'notosansarabic/NotoSansArabic%5Bwdth,wght%5D.ttf' },
	'Noto Sans SC': { file: 'NotoSansSC.ttf', url: 'notosanssc/NotoSansSC%5Bwght%5D.ttf' },
	'Noto Sans JP': { file: 'NotoSansJP.ttf', url: 'notosansjp/NotoSansJP%5Bwght%5D.ttf' },
};

// The site palette (site/src/styles/custom.css), as sRGB for files that cannot read CSS.
function oklch(l, c, h) {
	const a = c * Math.cos((h * Math.PI) / 180);
	const b = c * Math.sin((h * Math.PI) / 180);
	const [L, M, S] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
	const linear = [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
	return `#${linear.map((v) => {
		const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
		return Math.round(Math.min(1, Math.max(0, s)) * 255).toString(16).padStart(2, '0');
	}).join('')}`;
}
const THEMES = {
	light: { ink: oklch(0.145, 0, 0), paper: '#ffffff', muted: oklch(0.46, 0, 0), rule: oklch(0.87, 0, 0), green: oklch(0.5, 0.15, 145), gold: oklch(0.84, 0.18, 87), onGold: oklch(0.2, 0.04, 87) },
	dark: { ink: oklch(0.985, 0, 0), paper: oklch(0.145, 0, 0), muted: oklch(0.708, 0, 0), rule: oklch(0.4, 0, 0), green: oklch(0.72, 0.15, 145), gold: oklch(0.86, 0.18, 87), onGold: oklch(0.2, 0.04, 87) },
};

const W = 400;
const SCRIPT = { arabic: /[؀-ۿݐ-ݿﭐ-﷿ﹰ-ﻼ]/, cjk: /[぀-ヿ㐀-䶿一-鿿＀-￯　-〿]/, cyrillic: /[Ѐ-ԯ]/ };
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const round = (n) => Math.round(n * 100) / 100;

function tool(name, args, options = {}) {
	try {
		return execFileSync(name, args, { encoding: 'utf8', ...options });
	} catch (error) {
		if (error.code === 'ENOENT') throw new Error(`${name} is not installed. See the header of scripts/build-figures.mjs.`);
		throw error;
	}
}

function setUpFonts() {
	fs.mkdirSync(FONT_DIR, { recursive: true });
	for (const font of Object.values(FONTS)) {
		const file = path.join(FONT_DIR, font.file);
		if (fs.existsSync(file)) continue;
		console.log(`downloading ${font.file}`);
		tool('curl', ['-fsSL', `${FONT_BASE}/${font.url}`, '-o', file]);
	}
	// rsvg-convert sees only these fonts, so a missing glyph cannot fall back unseen.
	const conf = path.join(CACHE, 'fonts.conf');
	fs.writeFileSync(conf, `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig><dir>${FONT_DIR}</dir><cachedir>${path.join(CACHE, 'fontconfig')}</cachedir></fontconfig>\n`);
	return { ...process.env, FONTCONFIG_FILE: conf, PANGOCAIRO_BACKEND: 'fc' };
}

const coverage = new Map();
function covers(family, text) {
	if (!coverage.has(family)) {
		const ranges = tool('fc-query', ['--format=%{charset}', path.join(FONT_DIR, FONTS[family].file)]).split(/\s+/).filter(Boolean)
			.map((part) => part.split('-').map((hex) => Number.parseInt(hex, 16))).map(([from, to = from]) => [from, to]);
		coverage.set(family, (code) => ranges.some(([from, to]) => code >= from && code <= to));
	}
	return [...text].every((char) => /\s/.test(char) || coverage.get(family)(char.codePointAt(0)));
}

// One face for each piece of text: the brand face when it has every letter,
// the Noto face of the script otherwise. A word never mixes two faces.
function fontFor(text, han) {
	const family = SCRIPT.arabic.test(text) ? 'Noto Sans Arabic'
		: SCRIPT.cjk.test(text) ? han
		: SCRIPT.cyrillic.test(text) ? 'Noto Sans'
		: covers('Instrument Sans', text) ? 'Instrument Sans' : 'Noto Sans';
	if (!covers(family, text)) throw new Error(`"${text}" has a character that ${family} does not have`);
	return family;
}

const shapes = new Map();
function shape(text, family, weight) {
	const key = `${family}|${weight}|${text}`;
	if (!shapes.has(key)) {
		const glyphs = JSON.parse(tool('hb-shape', [path.join(FONT_DIR, FONTS[family].file), `--variations=wght=${weight}`, '--output-format=json', '--font-size=1000', text]));
		shapes.set(key, glyphs);
	}
	return shapes.get(key);
}
const widthOf = (text, family, weight, size) => (shape(text, family, weight).reduce((sum, glyph) => sum + glyph.ax, 0) * size) / 1000;

class Figure {
	constructor(theme, han) {
		this.theme = THEMES[theme];
		this.han = han;
		this.parts = [];
		this.height = 0;
	}
	// Draws text and returns the size it was drawn at. `max` shrinks long text to fit.
	text(value, { x, y, size, weight = 400, fill = this.theme.ink, anchor = 'middle', max }) {
		const family = fontFor(value, this.han);
		let drawn = size;
		if (max) drawn = Math.min(size, Math.floor((size * max) / widthOf(value, family, weight, size) * 10) / 10);
		this.parts.push(`<text x="${round(x)}" y="${round(y)}" font-family="${family}" font-size="${drawn}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(value)}</text>`);
		return drawn;
	}
	width(value, size, weight = 400) {
		return widthOf(value, fontFor(value, this.han), weight, size);
	}
	rect({ x, y, width, height, radius = 0, fill = 'none', stroke }) {
		this.parts.push(`<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" rx="${radius}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="1"` : ''}/>`);
	}
	line(points, { stroke = this.theme.rule, width = 1, dash } = {}) {
		this.parts.push(`<polyline points="${points.map(([x, y]) => `${round(x)},${round(y)}`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`);
	}
	arrow(from, to, y, stroke = this.theme.muted) {
		const head = to > from ? -6 : 6;
		this.line([[from, y], [to, y]], { stroke, width: 1.5 });
		this.line([[to + head, y - 4], [to, y], [to + head, y + 4]], { stroke, width: 1.5 });
	}
	svg() {
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Math.ceil(this.height)}" width="${W}" height="${Math.ceil(this.height)}">\n${this.parts.join('\n')}\n</svg>\n`;
	}
}

// Signs: the words as plates, six to a figure. Green marks a way in or out,
// gold a warning or a ban, and the neutral plate everything else.
function signs(fig, { items }) {
	const { theme } = fig;
	const gap = 16;
	const cell = (W - gap) / 2;
	const double = items.some((item) => item.second);
	const plate = double ? 96 : 76;
	const row = plate + (items.some((item) => item.reading) ? 76 : 56);
	const plates = {
		way: { fill: theme.green, text: theme.paper },
		warn: { fill: theme.gold, text: theme.onGold },
		info: { fill: theme.ink, text: theme.paper },
	};
	items.forEach((item, index) => {
		const x = (index % 2) * (cell + gap);
		const y = Math.floor(index / 2) * row;
		const center = x + cell / 2;
		const style = plates[item.kind];
		if (!style) throw new Error(`sign "${item.text}" needs kind way, warn or info`);
		fig.rect({ x, y, width: cell, height: plate, radius: 10, fill: style.fill });
		if (item.second) {
			fig.text(item.text, { x: center, y: y + 40, size: 24, weight: 700, fill: style.text, max: cell - 28 });
			fig.text(item.second, { x: center, y: y + 76, size: 26, weight: 600, fill: style.text, max: cell - 28 });
		} else {
			const size = fig.text(item.text, { x: center, y: y + plate / 2 + 11, size: 30, weight: 700, fill: style.text, max: cell - 28 });
			if (size < 16) throw new Error(`sign "${item.text}" is too long for a plate`);
		}
		fig.text(item.meaning, { x: center, y: y + plate + 26, size: 17, weight: 600, max: cell });
		if (item.reading) fig.text(item.reading, { x: center, y: y + plate + 48, size: 15, fill: theme.muted, max: cell });
	});
	fig.height = Math.ceil(items.length / 2) * row - 14;
}

// Tones: one pitch contour for each tone on a scale of 1 (low) to 5 (high).
// A dashed part is the part of the contour that running speech drops.
function tones(fig, { low, high, items }) {
	const { theme } = fig;
	const left = 64;
	const top = 14;
	const step = 34;
	const level = (pitch) => top + (5 - pitch) * step;
	const panel = (W - left) / items.length;
	for (let pitch = 1; pitch <= 5; pitch++) {
		fig.line([[left, level(pitch)], [W, level(pitch)]]);
		const label = pitch === 5 ? `5 ${high}` : pitch === 1 ? `1 ${low}` : String(pitch);
		fig.text(label, { x: left - 12, y: level(pitch) + 5, size: 14, fill: theme.muted, anchor: 'end' });
	}
	items.forEach((item, index) => {
		const from = left + index * panel + 16;
		const to = left + (index + 1) * panel - 16;
		const at = (i, count) => from + ((to - from) * i) / (count - 1);
		const points = item.pitch.map((pitch, i) => [at(i, item.pitch.length), level(pitch)]);
		const solid = item.dashedFrom ? points.slice(0, item.dashedFrom + 1) : points;
		fig.line(solid, { stroke: theme.green, width: 4 });
		if (item.dashedFrom) fig.line(points.slice(item.dashedFrom), { stroke: theme.green, width: 2.5, dash: '2 7' });
		const center = (from + to) / 2;
		fig.text(item.example, { x: center, y: level(1) + 44, size: 22, weight: 600 });
		fig.text(item.name, { x: center, y: level(1) + 68, size: 15, fill: theme.muted });
	});
	fig.height = level(1) + 76;
}

// A line of text in parts. "accent" parts are green and underlined, "highlight"
// parts sit on gold, and plain parts stay in ink. Returns the line's extent.
function parts(fig, segments, { y, size, weight = 500 }) {
	const { theme } = fig;
	const widths = segments.map((segment) => fig.width(segment.text, size, weight));
	let x = (W - widths.reduce((sum, width) => sum + width, 0)) / 2;
	segments.forEach((segment, index) => {
		const width = widths[index];
		if (segment.style === 'highlight') fig.rect({ x: x - 1, y: y - size * 0.95, width: width + 2, height: size * 1.3, radius: 4, fill: theme.gold });
		const fill = segment.style === 'accent' ? theme.green : segment.style === 'highlight' ? theme.onGold : theme.ink;
		fig.text(segment.text, { x, y, size, weight, fill, anchor: 'start' });
		if (segment.style === 'accent') fig.line([[x + 2, y + size * 0.3], [x + width - 2, y + size * 0.3]], { stroke: theme.green, width: 2.5 });
		x += width;
	});
}

// Segments: one sentence, each part marked by the script it is written in.
function segments(fig, { sentence, reading, meaning, legend }) {
	const { theme } = fig;
	parts(fig, sentence, { y: 40, size: 31 });
	fig.text(reading, { x: W / 2, y: 82, size: 17, fill: theme.muted, max: W });
	fig.text(meaning, { x: W / 2, y: 106, size: 17, weight: 600, max: W });
	fig.line([[0, 128], [W, 128]]);
	legend.forEach((entry, index) => {
		const y = 164 + index * 40;
		const size = 24;
		const width = fig.width(entry.sample, size, 500);
		const x = 14;
		if (entry.style === 'highlight') fig.rect({ x: x - 3, y: y - size * 0.95, width: width + 6, height: size * 1.3, radius: 4, fill: theme.gold });
		const fill = entry.style === 'accent' ? theme.green : entry.style === 'highlight' ? theme.onGold : theme.ink;
		fig.text(entry.sample, { x, y, size, weight: 500, fill, anchor: 'start' });
		if (entry.style === 'accent') fig.line([[x + 1, y + size * 0.3], [x + width - 1, y + size * 0.3]], { stroke: theme.green, width: 2.5 });
		fig.text(entry.name, { x: 64, y: y - 2, size: 16, weight: 600, anchor: 'start' });
		fig.text(entry.use, { x: 64 + fig.width(entry.name, 16, 600) + 10, y: y - 2, size: 15, fill: theme.muted, anchor: 'start' });
	});
	fig.height = 164 + (legend.length - 1) * 40 + 14;
}

// Lookalikes: letters that look like Latin letters, each with its real sound,
// then one word that shows what goes wrong.
function lookalikes(fig, { letters, word }) {
	const { theme } = fig;
	const gap = 10;
	const tile = (W - gap * (letters.length - 1)) / letters.length;
	letters.forEach((entry, index) => {
		const x = index * (tile + gap);
		fig.rect({ x: x + 0.5, y: 0.5, width: tile - 1, height: 63, radius: 8, stroke: theme.rule });
		fig.text(entry.letter, { x: x + tile / 2, y: 44, size: 34, weight: 600 });
		fig.text(entry.sound, { x: x + tile / 2, y: 90, size: 19, weight: 700, fill: theme.green });
	});
	fig.line([[0, 112], [W, 112]]);
	parts(fig, word.segments, { y: 158, size: 34, weight: 600 });
	fig.text(word.reading, { x: W / 2, y: 196, size: 18, weight: 600, fill: theme.green });
	fig.text(word.note, { x: W / 2, y: 220, size: 15, fill: theme.muted, max: W });
	fig.height = 228;
}

// Joining: one Arabic-script word with a bracket under each group of letters
// that join, and the same letters written alone under the bracket.
function joining(fig, { word, groups, direction }) {
	const { theme } = fig;
	const size = 76;
	const family = 'Noto Sans Arabic';
	const glyphs = shape(word, family, 500);
	const total = (glyphs.reduce((sum, glyph) => sum + glyph.ax, 0) * size) / 1000;
	const start = (W - total) / 2;
	fig.arrow(W / 2 + 70, W / 2 - 70, 12);
	fig.text(direction, { x: W / 2, y: 36, size: 14, fill: theme.muted });
	fig.text(word, { x: W / 2, y: 126, size, weight: 500 });
	// Glyphs come back in visual order, left to right. `cl` is the index of the
	// letter in the word, so each group's extent is the sum over its letters.
	const letters = [...word];
	groups.forEach((group) => {
		let from = Infinity;
		let to = -Infinity;
		let x = start;
		for (const glyph of glyphs) {
			const advance = (glyph.ax * size) / 1000;
			if (group.includes(glyph.cl) && advance > 0) {
				from = Math.min(from, x);
				to = Math.max(to, x + advance);
			}
			x += advance;
		}
		const y = 156;
		fig.line([[from + 4, y - 6], [from + 4, y], [to - 4, y], [to - 4, y - 6]], { stroke: theme.green, width: 2 });
		const alone = [...group].sort((a, b) => a - b).map((index) => letters[index]);
		const spread = 30;
		// Arabic script runs right to left, so the first letter stands on the right.
		alone.forEach((letter, index) => {
			const offset = ((alone.length - 1) / 2 - index) * spread;
			fig.text(letter, { x: (from + to) / 2 + offset, y: y + 38, size: 26, fill: theme.muted });
		});
	});
	fig.height = 206;
}

// Two scripts: the same words in the two scripts of one language, with the
// reading direction of each column.
function twoScripts(fig, { left, right, rows }) {
	const { theme } = fig;
	const columns = [W * 0.27, W * 0.73];
	fig.text(left.name, { x: columns[0], y: 16, size: 15, weight: 600 });
	fig.text(right.name, { x: columns[1], y: 16, size: 15, weight: 600 });
	[left, right].forEach((column, index) => {
		const rtl = column.direction === 'rtl';
		fig.arrow(columns[index] + (rtl ? 36 : -36), columns[index] + (rtl ? -36 : 36), 34);
	});
	rows.forEach((row, index) => {
		const y = 52 + index * 84;
		fig.line([[0, y], [W, y]]);
		fig.text(row.left, { x: columns[0], y: y + 40, size: 28, weight: 500 });
		fig.text(row.right, { x: columns[1], y: y + 42, size: 32, weight: 500 });
		fig.text(`${row.reading}: ${row.meaning}`, { x: W / 2, y: y + 68, size: 15, fill: theme.muted });
	});
	fig.height = 52 + rows.length * 84 - 6;
}

const TYPES = { signs, tones, segments, lookalikes, joining, 'two-scripts': twoScripts };

function build(slug, env) {
	const dir = path.join(ROOT, 'languages', slug, 'figures');
	const source = path.join(dir, 'figures.json');
	if (!fs.existsSync(source)) return 0;
	const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'languages', slug, 'guide.json'), 'utf8'));
	const han = guide.scripts?.cjk === 'ja' ? 'Noto Sans JP' : 'Noto Sans SC';
	const figures = JSON.parse(fs.readFileSync(source, 'utf8'));
	const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'languide-figures-'));
	for (const figure of figures) {
		const draw = TYPES[figure.type];
		if (!draw) throw new Error(`${slug}/${figure.name}: unknown figure type "${figure.type}"`);
		for (const theme of ['light', 'dark']) {
			const fig = new Figure(theme, han);
			draw(fig, figure);
			const name = theme === 'light' ? `${figure.name}.svg` : `${figure.name}-dark.svg`;
			const draft = path.join(temp, name);
			fs.writeFileSync(draft, fig.svg());
			// cairo writes the glyph outlines into the file and drops the font names.
			// Two decimals are enough at this size, and they halve the file.
			const outlined = tool('rsvg-convert', ['-f', 'svg', draft], { env }).replace(/-?\d+\.\d{3,}/g, (n) => String(Math.round(Number(n) * 100) / 100));
			fs.writeFileSync(path.join(dir, name), outlined);
		}
	}
	fs.rmSync(temp, { recursive: true, force: true });
	return figures.length;
}

const wanted = process.argv.slice(2);
const slugs = wanted.length ? wanted : fs.readdirSync(path.join(ROOT, 'languages')).sort();
const env = setUpFonts();
let count = 0;
for (const slug of slugs) count += build(slug, env);
console.log(`built ${count} figures, light and dark`);
