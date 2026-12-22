// Builds the README's badges, link buttons and screenshot in the portfolio's neutral theme: a
// light and a dark copy of each. The README pairs them with <picture>, so GitHub shows the copy
// that matches the reader's theme.
//
// Run `npm run assets`. Everything in assets/ is regenerated. To add a tool, add it to `stack`
// below, run the script, and copy one of the badge lines in README.md.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import opentype from "opentype.js"
import sharp from "sharp"
import * as si from "simple-icons"

const root = new URL("../", import.meta.url)
const sources = new URL("scripts/sources/", root)
const assets = new URL("assets/", root)

// The portfolio's text colours. The screenshot's edge uses the text colour at low opacity, so it
// sits on GitHub's page colour in either theme.
const themes = {
  dark: { fg: "#fafafa", line: 0.16 },
  light: { fg: "#0a0a0a", line: 0.13 },
}

// Text is set in Geist and converted to outlines: an SVG shown through <img> cannot load fonts.
const font = opentype.loadSync(new URL("node_modules/geist/dist/fonts/geist-sans/Geist-Medium.ttf", root).pathname)

// ---------------------------------------------------------------------------------------------
// Glyphs. Each is { viewBox, body(colour) }, so one shape serves both themes.

const simple = (icon) => ({ viewBox: "0 0 24 24", body: (c) => `<path fill="${c}" d="${icon.path}"/>` })

const lucide = (inner) => ({
  viewBox: "0 0 24 24",
  body: (c) =>
    `<g fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`,
})

// Marks Simple Icons doesn't carry, cleaned to one colour (sources: see scripts/sources/README.md).
async function customSvg(name) {
  const svg = await readFile(new URL(`${name}.svg`, sources), "utf8")
  const viewBox = svg.match(/viewBox="([^"]+)"/)[1]
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "")
  return fitted({ viewBox, body: (c) => `<g fill="${c}">${inner}</g>` })
}

// Crops a glyph's viewBox to a square around its ink, like Simple Icons' 24px grid.
async function fitted(glyph) {
  const [x, y, w, h] = glyph.viewBox.split(/\s+/).map(Number)
  const px = 1024
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${glyph.viewBox}" width="${px}" height="${px}">${glyph.body("#000")}</svg>`
  const { info } = await sharp(Buffer.from(svg)).trim().toBuffer({ resolveWithObject: true })
  // sharp reports the trimmed offsets as negative numbers.
  const left = x + Math.abs(info.trimOffsetLeft) * (w / px)
  const top = y + Math.abs(info.trimOffsetTop) * (h / px)
  const bw = info.width * (w / px)
  const bh = info.height * (h / px)
  const side = Math.max(bw, bh)
  const vb = [left - (side - bw) / 2, top - (side - bh) / 2, side, side].map((n) => +n.toFixed(3)).join(" ")
  return { viewBox: vb, body: glyph.body }
}

// How much of a pixel to keep: all of the dark ones and none of the white.
const darkness = (r, g, b) => (0.9 - (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) / 0.3
// VectorCraft's mark is cream on red. Keep the red, so the mark shows as a cut-out.
const redness = (r, g, b) => (r - b - 60) / 60

// App artwork has no one-colour mark. Turn it into one, then crop to the ink and pad to a square.
async function rasterInk(file, inkOf = darkness) {
  const { data, info } = await sharp(new URL(file, sources).pathname)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const ink = Buffer.alloc(info.width * info.height)
  for (let i = 0; i < ink.length; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4)
    ink[i] = Math.round(Math.min(1, Math.max(0, inkOf(r, g, b))) * a)
  }
  const mask = await sharp(ink, { raw: { width: info.width, height: info.height, channels: 1 } })
    .trim({ background: "#000000" })
    .extractChannel(0)
    .toBuffer({ resolveWithObject: true })
  const size = Math.max(mask.info.width, mask.info.height)
  const padded = await sharp(mask.data, { raw: { width: mask.info.width, height: mask.info.height, channels: 1 } })
    .extend({
      top: Math.floor((size - mask.info.height) / 2),
      bottom: Math.ceil((size - mask.info.height) / 2),
      left: Math.floor((size - mask.info.width) / 2),
      right: Math.ceil((size - mask.info.width) / 2),
      background: "#000000",
    })
    .png()
    .toBuffer()
  // sharp resizes before it extends, whatever the order of the calls, so this is a second step.
  const square = await sharp(padded).resize(96, 96).extractChannel(0).raw().toBuffer()
  const png = {}
  for (const { fg } of Object.values(themes)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(fg.slice(i, i + 2), 16))
    const pixels = Buffer.alloc(96 * 96 * 4)
    for (let i = 0; i < 96 * 96; i++) pixels.set([r, g, b, square[i]], i * 4)
    png[fg] = (await sharp(pixels, { raw: { width: 96, height: 96, channels: 4 } }).png().toBuffer()).toString("base64")
  }
  return {
    viewBox: "0 0 96 96",
    body: (c) => `<image width="96" height="96" href="data:image/png;base64,${png[c]}"/>`,
  }
}

// ---------------------------------------------------------------------------------------------
// The portfolio's stack (portfolio/lib/portfolio.ts) and the link buttons.

const stack = [
  ["typescript", "TypeScript", simple(si.siTypescript)],
  ["rust", "Rust", simple(si.siRust)],
  ["react", "React", simple(si.siReact)],
  ["tauri", "Tauri", simple(si.siTauri)],
  ["laravel", "Laravel", simple(si.siLaravel)],
  ["tailwindcss", "Tailwind CSS", simple(si.siTailwindcss)],

  ["javascript", "JavaScript", simple(si.siJavascript)],
  ["go", "Go", simple(si.siGo)],
  ["python", "Python", simple(si.siPython)],
  ["php", "PHP", simple(si.siPhp)],
  ["java", "Java", await customSvg("java")],
  ["c", "C", simple(si.siC)],
  ["cplusplus", "C++", simple(si.siCplusplus)],
  ["zig", "Zig", simple(si.siZig)],
  ["bash", "Bash", simple(si.siGnubash)],
  ["html", "HTML", simple(si.siHtml5)],
  ["css", "CSS", simple(si.siCss)],

  ["nextjs", "Next.js", simple(si.siNextdotjs)],
  ["vue", "Vue", simple(si.siVuedotjs)],
  ["angular", "Angular", simple(si.siAngular)],
  ["symfony", "Symfony", simple(si.siSymfony)],
  ["electron", "Electron", simple(si.siElectron)],

  ["nodejs", "Node.js", simple(si.siNodedotjs)],
  ["bun", "Bun", simple(si.siBun)],
  ["deno", "Deno", simple(si.siDeno)],
  ["vite", "Vite", simple(si.siVite)],

  ["figma", "Figma", simple(si.siFigma)],
  ["framer", "Framer", simple(si.siFramer)],
  ["vectorcraft", "VectorCraft", await rasterInk("vectorcraft.svg", redness)],

  ["claude", "Claude", simple(si.siClaude)],
  ["codex", "Codex", await customSvg("codex")],
  ["t3-code", "T3 Code", await rasterInk("t3-code.webp")],
  ["muse", "Muse", await rasterInk("muse.webp")],
  ["grok-bot", "Grok Bot", await rasterInk("grok-bot.webp")],
  ["zed", "Zed", simple(si.siZedindustries)],
  ["jetbrains", "JetBrains IDEs", simple(si.siJetbrains)],
]

const buttons = [
  ["globe", "Website", lucide(`<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>`)],
  ["x", "X", simple(si.siX)],
  ["linkedin", "LinkedIn", await customSvg("linkedin")],
  ["mail", "Email", lucide(`<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>`)],
]

// ---------------------------------------------------------------------------------------------
// Drawing.

const round = (n) => +n.toFixed(2)
const place = (glyph, x, y, size, colour) =>
  `<svg x="${round(x)}" y="${round(y)}" width="${size}" height="${size}" viewBox="${glyph.viewBox}">${glyph.body(colour)}</svg>`
const svg = (w, h, label, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><title>${label}</title>${inner}</svg>\n`

// The portfolio's .tool: a 15px icon and a Geist Medium 14px label, with no frame. The space on
// the right separates it from the next one and keeps the first one flush with the text above.
function badge(glyph, label, t) {
  const h = 26, icon = 15, size = 14, gap = 8, end = 12
  const w = Math.ceil(icon + gap + font.getAdvanceWidth(label, size) + end)
  // Centre the capitals on the badge's middle.
  const baseline = h / 2 + (font.tables.os2.sCapHeight / font.unitsPerEm) * size * 0.5
  const text = `<path fill="${t.fg}" d="${font.getPath(label, icon + gap, baseline, size).toPathData(2)}"/>`
  return svg(w, h, label, place(glyph, 0, (h - icon) / 2, icon, t.fg) + text)
}

// The portfolio's icon links: an 18px icon in a 32px tall target.
function iconButton(glyph, label, t) {
  const w = 32, h = 32, icon = 18
  return svg(w, h, label, place(glyph, 0, (h - icon) / 2, icon, t.fg))
}

// Rounds the screenshot's corners and draws its edge, as the portfolio does with CSS.
async function screenshot(theme, t) {
  const image = sharp(new URL(`arden-code-${theme}.webp`, sources).pathname)
  const { width: w, height: h } = await image.metadata()
  const shape = (attributes) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect ${attributes}/></svg>`)
  return image
    .ensureAlpha()
    .composite([
      { input: shape(`x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="26" fill="none" stroke="${t.fg}" stroke-opacity="${t.line}" stroke-width="3"`) },
      { input: shape(`width="${w}" height="${h}" rx="28"`), blend: "dest-in" },
    ])
    .webp({ nearLossless: true, quality: 60, effort: 6 })
    .toBuffer()
}

// ---------------------------------------------------------------------------------------------

const files = new Map()
for (const [theme, t] of Object.entries(themes)) {
  for (const [slug, label, glyph] of stack) files.set(`badges/${theme}/${slug}.svg`, badge(glyph, label, t))
  for (const [slug, label, glyph] of buttons) files.set(`buttons/${theme}/${slug}.svg`, iconButton(glyph, label, t))
  files.set(`arden-code/${theme}.webp`, await screenshot(theme, t))
}

await rm(assets, { recursive: true, force: true })
for (const [path, content] of files) {
  const url = new URL(path, assets)
  await mkdir(new URL(".", url), { recursive: true })
  await writeFile(url, content)
}
console.log(`Wrote ${files.size} files to assets/`)
