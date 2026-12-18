import JSZip from "jszip";
import type { FullBook } from "@/lib/book-data";
import { escapeXml as x, paragraphs } from "@/lib/book-text";
import { coverSvg } from "@/lib/cover";

const CSS = `body{font-family:Georgia,serif;line-height:1.6;margin:0 5%}
h1,h2{font-family:Georgia,serif;color:#001b43;text-align:center}
h1.chapter{margin:2em 0 1em}
p{margin:0;text-indent:1.5em;text-align:justify}
p.center,p.imprint{text-indent:0;text-align:center}
p.imprint{margin-top:3em;font-size:.8em;letter-spacing:.15em;text-transform:uppercase;color:#78716c}
.title{margin-top:30%}.dedication{margin-top:40%;font-style:italic}
.copyright p{text-indent:0;font-size:.8em;margin-top:1em}
.about p,.blurb p{text-indent:0;margin-top:.8em}
.illustration{text-align:center;margin:0 0 1.5em}.illustration img{max-width:100%;max-height:60vh}`;

function page(title: string, body: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head><meta charset="UTF-8"/><title>${x(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>${body}</body></html>`;
}

const paras = (text: string, cls = "") =>
  paragraphs(text)
    .map((p) => `<p${cls ? ` class="${cls}"` : ""}>${x(p)}</p>`)
    .join("\n");

/** Builds an EPUB 3 file for a finished book. */
export async function buildEpub(
  book: FullBook,
  images: Record<string, Uint8Array> = {},
): Promise<{ bytes: Uint8Array; filename: string }> {
  const media = (path: string) => (path.endsWith(".png") ? { ext: "png", type: "image/png" } : { ext: "jpg", type: "image/jpeg" });
  const extra: { id: string; href: string; type: string; data: Uint8Array; props?: string }[] = [];
  const coverPath = book.cover_image && images[book.cover_image] ? book.cover_image : null;
  if (coverPath) {
    const m = media(coverPath);
    extra.push({ id: "cover-image", href: `images/cover.${m.ext}`, type: m.type, data: images[coverPath], props: "cover-image" });
  }
  const illus: Record<number, string[]> = {};
  for (const c of book.chapters) {
    illus[c.number] = [];
    c.illustrations.forEach((p, i) => {
      if (!images[p]) return;
      const m = media(p);
      const href = `images/chapter-${c.number}-${i + 1}.${m.ext}`;
      extra.push({ id: `img-ch${c.number}-${i + 1}`, href, type: m.type, data: images[p] });
      illus[c.number].push(href);
    });
  }

  const title = book.title || "Untitled";
  const author = book.author_name;
  const year = new Date(book.approved_at ?? Date.now()).getFullYear();
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");

  type Item = { id: string; file: string; title: string; body: string; props?: string };
  const items: Item[] = [
    { id: "cover", file: "cover.xhtml", title: "Cover", body: `<div style="text-align:center"><img src="${coverPath ? extra[0].href : "cover.svg"}" alt="${x(title)} cover" style="max-width:100%;max-height:100%"/></div>` },
    { id: "titlepage", file: "title.xhtml", title: "Title page", body: `<div class="title"><h1>${x(title)}</h1><p class="center">by ${x(author)}</p><p class="imprint">WHQ Learning Hub · StoryLab</p></div>` },
    { id: "copyright", file: "copyright.xhtml", title: "Copyright", body: `<div class="copyright"><p>${x(title)}</p><p>© ${year} ${x(author)} and WHQ Learning Hub. All rights reserved.</p><p>Written during a WHQ Learning Hub creative writing workshop.</p></div>` },
  ];
  if (book.dedication) items.push({ id: "dedication", file: "dedication.xhtml", title: "Dedication", body: `<div class="dedication">${paras(book.dedication, "center")}</div>` });
  for (const c of book.chapters) {
    items.push({ id: `ch${c.number}`, file: `chapter-${c.number}.xhtml`, title: `Chapter ${c.number}`, body: `<h1 class="chapter">Chapter ${c.number}</h1>\n${illus[c.number].map((h, i) => `<div class="illustration"><img src="${h}" alt="Chapter ${c.number}, picture ${i + 1}"/></div>\n`).join("")}${paras(c.content)}` });
  }
  if (book.about_author) items.push({ id: "about", file: "about.xhtml", title: "About the author", body: `<div class="about"><h2>About the author</h2>${paras(book.about_author)}</div>` });
  if (book.blurb) items.push({ id: "blurb", file: "blurb.xhtml", title: "About this book", body: `<div class="blurb"><h2>${x(title)}</h2>${paras(book.blurb)}</div>` });

  const nav = `<nav epub:type="toc" id="toc"><h2>Contents</h2><ol>${items
    .filter((i) => i.id !== "cover")
    .map((i) => `<li><a href="${i.file}">${x(i.title)}</a></li>`)
    .join("")}</ol></nav>`;

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">urn:uuid:${book.id}</dc:identifier>
<dc:title>${x(title)}</dc:title>
<dc:creator>${x(author)}</dc:creator>
<dc:language>en</dc:language>
<dc:publisher>WHQ Learning Hub</dc:publisher>
<dc:rights>© ${year} ${x(author)} and WHQ Learning Hub</dc:rights>
${book.blurb ? `<dc:description>${x(book.blurb)}</dc:description>` : ""}
<meta property="dcterms:modified">${modified}</meta>
<meta name="cover" content="cover-image"/>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="style.css" media-type="text/css"/>
${coverPath ? "" : `<item id="cover-image" href="cover.svg" media-type="image/svg+xml" properties="cover-image"/>`}
${extra.map((e) => `<item id="${e.id}" href="${e.href}" media-type="${e.type}"${e.props ? ` properties="${e.props}"` : ""}/>`).join("\n")}
${items.map((i) => `<item id="${i.id}" href="${i.file}" media-type="application/xhtml+xml"${i.props ? ` properties="${i.props}"` : ""}/>`).join("\n")}
</manifest>
<spine>
${items.map((i) => `<itemref idref="${i.id}"/>`).join("\n")}
</spine>
</package>`;

  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  );
  zip.file("OEBPS/content.opf", opf);
  zip.file("OEBPS/style.css", CSS);
  zip.file("OEBPS/nav.xhtml", page("Contents", nav));
  if (!coverPath) zip.file("OEBPS/cover.svg", coverSvg({ title, author, genre: book.genre, style: book.cover_style }));
  for (const e of extra) zip.file(`OEBPS/${e.href}`, e.data, { compression: "STORE", createFolders: false });
  for (const i of items) zip.file(`OEBPS/${i.file}`, page(i.title, i.body));

  const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", mimeType: "application/epub+zip" });
  const filename = (title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "book") + ".epub";
  return { bytes, filename };
}
