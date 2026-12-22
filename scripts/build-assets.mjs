// Builds the README's stack, link buttons and screenshot to match the portfolio: a light and a dark copy of each.
// The README pairs them with <picture>, so GitHub shows the copy that matches the reader's theme.
//
// Run `npm run assets`. It rebuilds everything in assets/ and the Stack section of README.md. To add a tool, put its
// 20x20 tile in scripts/sources/tiles/ and its name in `stack` below.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import opentype from "opentype.js"
import sharp from "sharp"

const root = new URL("../", import.meta.url)
const sources = new URL("scripts/sources/", root)
const assets = new URL("assets/", root)

// The portfolio's text colours and the edge around its screenshot.
const themes = {
  dark: { text: "#fafafa", quiet: "#a1a1a1", edge: "#292929" },
  light: { text: "#0a0a0a", quiet: "#696969", edge: "#dbdbdb" },
}

// Text is set in Geist and converted to outlines: an SVG shown through <img> cannot load fonts.
const geist = (weight) =>
  opentype.loadSync(new URL(`node_modules/geist/dist/fonts/geist-sans/Geist-${weight}.ttf`, root).pathname)
const fonts = { regular: geist("Regular"), medium: geist("Medium") }

// The portfolio's groups, in its order. The tools used most are marked `true`.
const stack = {
  Languages: [
    ["typescript", "TypeScript", true],
    ["rust", "Rust", true],
    ["javascript", "JavaScript"],
    ["go", "Go"],
    ["python", "Python"],
    ["php", "PHP"],
    ["c", "C"],
    ["cplusplus", "C++"],
    ["java", "Java"],
    ["zig", "Zig"],
    ["html", "HTML"],
    ["css", "CSS"],
    ["bash", "Bash"],
  ],
  Frameworks: [
    ["react", "React", true],
    ["tauri", "Tauri", true],
    ["laravel", "Laravel", true],
    ["tailwindcss", "Tailwind CSS", true],
    ["nextjs", "Next.js"],
    ["vue", "Vue"],
    ["angular", "Angular"],
    ["symfony", "Symfony"],
    ["electron", "Electron"],
    ["vite", "Vite"],
  ],
  "AI and editors": [
    ["claude", "Claude"],
    ["codex", "Codex"],
    ["muse", "Muse"],
    ["grok-bot", "Grok Bot"],
    ["t3-code", "T3 Code"],
    ["zed", "Zed"],
    ["jetbrains", "JetBrains"],
  ],
  Runtimes: [
    ["nodejs", "Node.js"],
    ["bun", "Bun"],
    ["deno", "Deno"],
  ],
  Design: [
    ["figma", "Figma"],
    ["framer", "Framer"],
    ["vectorcraft", "VectorCraft"],
  ],
}

const lucide = (inner) =>
  `<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`

const buttons = [
  ["globe", "Website", lucide(`<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>`)],
  ["x", "X", await source("x.svg")],
  ["linkedin", "LinkedIn", await source("linkedin.svg")],
  ["mail", "Email", lucide(`<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>`)],
]

async function source(path) {
  return readFile(new URL(path, sources), "utf8")
}

/** Puts one SVG inside another. */
const place = (drawing, x, y, size) =>
  drawing.trim().replace(/<svg[^>]*?(viewBox="[^"]+")[^>]*>/, `<svg x="${x}" y="${y}" width="${size}" height="${size}" $1>`)

const svg = (width, height, label, attributes, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"${attributes}><title>${label}</title>${inner}</svg>\n`

// A tile and its name, as in the portfolio's stack. All are equally wide, so they line up in columns however many fit
// on a row.
const cell = { width: 132, height: 32 }

async function tool([slug, label, main], theme) {
  const x = 1
  const y = (cell.height - 20) / 2
  const size = 14
  const font = main ? fonts.medium : fonts.regular
  // Centre the capitals on the tile's middle.
  const baseline = cell.height / 2 + ((font.tables.os2.sCapHeight / font.unitsPerEm) * size) / 2
  return svg(
    cell.width,
    cell.height,
    label,
    "",
    [
      `<clipPath id="tile"><rect x="${x}" y="${y}" width="20" height="20" rx="5.4"/></clipPath>`,
      `<g clip-path="url(#tile)">${place(await source(`tiles/${slug}.svg`), x, y, 20)}</g>`,
      `<rect x="${x - 0.5}" y="${y - 0.5}" width="21" height="21" rx="5.9" fill="none" stroke="${theme.text}" stroke-opacity="0.1"/>`,
      `<path fill="${main ? theme.text : theme.quiet}" d="${font.getPath(label, x + 28, baseline, size).toPathData(2)}"/>`,
    ].join(""),
  )
}

// The portfolio's icon links: an 18px icon in a 32px tall target.
const button = (label, drawing, theme) =>
  svg(32, 32, label, ` color="${theme.text}" fill="${theme.text}"`, place(drawing, 0, 7, 18))

// Rounds the screenshot's corners and draws its edge, as the portfolio does with CSS.
async function screenshot(name, theme) {
  const image = sharp(new URL(`arden-code-${name}.webp`, sources).pathname)
  const { width, height } = await image.metadata()
  const shape = (attributes) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect ${attributes}/></svg>`)
  return image
    .ensureAlpha()
    .composite([
      { input: shape(`x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="50" fill="none" stroke="${theme.edge}" stroke-width="3"`) },
      { input: shape(`width="${width}" height="${height}" rx="52"`), blend: "dest-in" },
    ])
    .webp({ nearLossless: true, quality: 60, effort: 6 })
    .toBuffer()
}

const files = new Map()
for (const [name, theme] of Object.entries(themes)) {
  for (const entry of Object.values(stack).flat()) files.set(`stack/${name}/${entry[0]}.svg`, await tool(entry, theme))
  for (const [slug, label, drawing] of buttons) files.set(`buttons/${name}/${slug}.svg`, button(label, drawing, theme))
  files.set(`arden-code/${name}.webp`, await screenshot(name, theme))
}

await rm(assets, { recursive: true, force: true })
for (const [path, content] of files) {
  const url = new URL(path, assets)
  await mkdir(new URL(".", url), { recursive: true })
  await writeFile(url, content)
}

const picture = ([slug, label]) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/stack/dark/${slug}.svg"><img src="assets/stack/light/${slug}.svg" alt="${label}" height="${cell.height}"></picture>`
const section = Object.entries(stack)
  .map(([title, tools]) => `###### ${title}\n\n${tools.map(picture).join("\n")}`)
  .join("\n\n")
const readme = new URL("README.md", root)
const page = await readFile(readme, "utf8")
await writeFile(readme, page.replace(/(<!-- stack -->\n)[\s\S]*?(\n<!-- \/stack -->)/, `$1\n${section}\n$2`))

console.log(`Wrote ${files.size} files to assets/ and the stack to README.md`)
