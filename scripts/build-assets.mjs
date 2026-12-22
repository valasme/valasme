// Builds the README's badges and link buttons: a light and a dark copy of each, on a transparent background. The README
// pairs them with <picture>, so GitHub shows the copy that matches the reader's theme.
//
// Run `npm run assets`. It rebuilds everything in assets/ and the stack in README.md. To add a tool, put its 20x20 icon
// in scripts/sources/tiles/ and its name in `stack` below.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import opentype from "opentype.js"

const root = new URL("../", import.meta.url)
const sources = new URL("scripts/sources/", root)
const assets = new URL("assets/", root)

// The portfolio's text colours. Borders use them at low opacity, so they sit on GitHub's page colour in either theme.
const themes = {
  dark: { text: "#fafafa", line: 0.14 },
  light: { text: "#0a0a0a", line: 0.11 },
}

// Text is set in Geist and converted to outlines: an SVG shown through <img> cannot load fonts.
const font = opentype.loadSync(new URL("node_modules/geist/dist/fonts/geist-sans/Geist-Medium.ttf", root).pathname)

// The portfolio's stack. The tools used most come first.
const stack = {
  languages: [
    ["typescript", "TypeScript"],
    ["rust", "Rust"],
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
  "frameworks & runtimes": [
    ["react", "React"],
    ["tauri", "Tauri"],
    ["laravel", "Laravel"],
    ["tailwindcss", "Tailwind CSS"],
    ["nextjs", "Next.js"],
    ["vue", "Vue"],
    ["angular", "Angular"],
    ["symfony", "Symfony"],
    ["electron", "Electron"],
    ["vite", "Vite"],
    ["nodejs", "Node.js"],
    ["bun", "Bun"],
    ["deno", "Deno"],
  ],
  design: [
    ["figma", "Figma"],
    ["framer", "Framer"],
    ["vectorcraft", "VectorCraft"],
  ],
  "ai & editors": [
    ["claude", "Claude"],
    ["codex", "Codex"],
    ["muse", "Muse"],
    ["grok-bot", "Grok Bot"],
    ["t3-code", "T3 Code"],
    ["zed", "Zed"],
    ["jetbrains", "JetBrains"],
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

const svg = (width, height, label, theme, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}" color="${theme.text}" fill="${theme.text}"><title>${label}</title><rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="8.5" fill="none" stroke="currentColor" stroke-opacity="${theme.line}"/>${inner}</svg>\n`

// A 20px icon with the same 5px around it on three sides, and a 13px label. The ring keeps white and black icons
// visible on the page.
const badgeHeight = 30

async function badge(slug, label, theme) {
  const inset = 5
  const start = inset + 20 + 7
  const size = 13
  const width = Math.ceil(start + font.getAdvanceWidth(label, size) + 9)
  // Centre the capitals on the badge's middle.
  const baseline = badgeHeight / 2 + ((font.tables.os2.sCapHeight / font.unitsPerEm) * size) / 2
  return svg(
    width,
    badgeHeight,
    label,
    theme,
    [
      `<clipPath id="tile"><rect x="${inset}" y="${inset}" width="20" height="20" rx="5"/></clipPath>`,
      // Shapes without a colour of their own are black, as in any SVG, and not the colour of the label.
      `<g clip-path="url(#tile)" fill="#000">${place(await source(`tiles/${slug}.svg`), inset, inset, 20)}</g>`,
      `<rect x="${inset - 0.5}" y="${inset - 0.5}" width="21" height="21" rx="5.5" fill="none" stroke="currentColor" stroke-opacity="0.1"/>`,
      `<path d="${font.getPath(label, start, baseline, size).toPathData(2)}"/>`,
    ].join(""),
  )
}

const button = (label, drawing, theme) => svg(32, 32, label, theme, place(drawing, 8, 8, 16))

const files = new Map()
for (const [name, theme] of Object.entries(themes)) {
  for (const [slug, label] of Object.values(stack).flat()) files.set(`badges/${name}/${slug}.svg`, await badge(slug, label, theme))
  for (const [slug, label, drawing] of buttons) files.set(`buttons/${name}/${slug}.svg`, button(label, drawing, theme))
}

await rm(assets, { recursive: true, force: true })
for (const [path, content] of files) {
  const url = new URL(path, assets)
  await mkdir(new URL(".", url), { recursive: true })
  await writeFile(url, content)
}

const picture = ([slug, label]) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/badges/dark/${slug}.svg"><img src="assets/badges/light/${slug}.svg" alt="${label}" height="${badgeHeight}"></picture>`
const section = Object.entries(stack)
  .map(([title, tools]) => `###### <samp>${title}</samp>\n\n${tools.map(picture).join("\n")}`)
  .join("\n\n")
const readme = new URL("README.md", root)
const page = await readFile(readme, "utf8")
await writeFile(readme, page.replace(/(<!-- stack -->\n)[\s\S]*?(\n<!-- \/stack -->)/, `$1\n${section}\n$2`))

console.log(`Wrote ${files.size} files to assets/ and the stack to README.md`)
