import { downloadImages, loadFullBook } from "@/lib/book-data";
import { buildEpub } from "@/lib/epub";

export async function GET(_req: Request, ctx: RouteContext<"/api/book/[id]/epub">) {
  const { id } = await ctx.params;
  const data = await loadFullBook(id);
  if (!data) return new Response("Not found", { status: 404 });
  if (data.book.status !== "complete") {
    return new Response("This book can be downloaded once the teacher approves it.", { status: 403 });
  }
  const images = await downloadImages([data.book.cover_image, ...data.book.chapters.flatMap((c) => c.illustrations)]);
  const { bytes, filename } = await buildEpub(data.book, images);
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "application/epub+zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
