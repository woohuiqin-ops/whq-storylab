/** Designed book covers drawn as SVG, so the same cover shows in the app and the EPUB. */

export const COVER_STYLES = {
  classic: { label: "Classic navy", bg: "#001b43", ink: "#ffffff", accent: "#d69c34", sub: "#d9e1ee" },
  cream: { label: "Cream and gold", bg: "#fbf6ea", ink: "#001b43", accent: "#c98f27", sub: "#5b6478" },
  gold: { label: "Bold gold", bg: "#c98f27", ink: "#001b43", accent: "#ffffff", sub: "#00132f" },
} as const;
export type CoverStyle = keyof typeof COVER_STYLES;

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Breaks text into lines of at most `max` characters, on word boundaries. */
function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if ((line + " " + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 5);
}

export function coverSvg(opts: { title: string; author: string; genre?: string; style?: string }): string {
  const s = COVER_STYLES[(opts.style as CoverStyle) in COVER_STYLES ? (opts.style as CoverStyle) : "classic"];
  const title = opts.title.trim() || "Untitled";
  const lines = wrap(title, title.length > 40 ? 16 : 13);
  const size = lines.length > 3 ? 92 : 112;
  const startY = 760 - ((lines.length - 1) * size * 1.1) / 2;
  const titleText = lines
    .map((l, i) => `<tspan x="800" y="${Math.round(startY + i * size * 1.1)}">${esc(l)}</tspan>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 2560" width="1600" height="2560">
<rect width="1600" height="2560" fill="${s.bg}"/>
<rect x="80" y="80" width="1440" height="2400" fill="none" stroke="${s.accent}" stroke-width="6"/>
<rect x="110" y="110" width="1380" height="2340" fill="none" stroke="${s.accent}" stroke-width="2"/>
<g fill="${s.accent}" transform="translate(800 330)">
<path d="M0 -60 L14 -18 L58 -18 L22 8 L36 50 L0 24 L-36 50 L-22 8 L-58 -18 L-14 -18 Z"/>
</g>
${opts.genre ? `<text x="800" y="500" text-anchor="middle" font-family="Georgia, serif" font-size="44" letter-spacing="12" fill="${s.sub}">${esc(opts.genre.toUpperCase())}</text>` : ""}
<text text-anchor="middle" font-family="'Playfair Display', Georgia, serif" font-weight="700" font-size="${size}" fill="${s.ink}">${titleText}</text>
<line x1="560" y1="${Math.round(startY + lines.length * size * 1.1 + 40)}" x2="1040" y2="${Math.round(startY + lines.length * size * 1.1 + 40)}" stroke="${s.accent}" stroke-width="5"/>
<text x="800" y="2150" text-anchor="middle" font-family="Georgia, serif" font-size="64" fill="${s.ink}">${esc(opts.author.trim() || "Author")}</text>
<text x="800" y="2330" text-anchor="middle" font-family="Georgia, serif" font-size="34" letter-spacing="10" fill="${s.sub}">WHQ LEARNING HUB · STORYLAB</text>
</svg>`;
}
