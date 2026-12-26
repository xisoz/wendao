import { createFileRoute } from "@tanstack/react-router";
import { esc } from "@/lib/site/markdown";

const STATIC_PATHS = [
  "/",
  "/name",
  "/name?tab=chart",
  "/liuyao",
  "/huangli",
  "/articles",
];

type SitemapArticle = { slug: string; updated_at: string | null; published_at: string | null };

async function loadArticles(): Promise<SitemapArticle[]> {
  try {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    return await sql.query<SitemapArticle>(
      `select slug, updated_at, published_at from articles where status = 'published' and published_at is not null and published_at <= now() order by published_at desc`,
    );
  } catch {
    const { fallbackArticles } = await import("@/lib/site/fallback-articles");
    return fallbackArticles.map((a) => ({
      slug: a.slug,
      updated_at: a.updated_at,
      published_at: a.published_at,
    }));
  }
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        const articles = await loadArticles();
        const entries: string[] = [];

        for (const p of STATIC_PATHS) {
          entries.push(`  <url><loc>${esc(`${origin}${p}`)}</loc></url>`);
        }
        for (const a of articles) {
          const rawDate = a.updated_at ?? a.published_at;
          const date = rawDate ? new Date(rawDate) : null;
          const lastmod =
            date && !Number.isNaN(date.getTime())
              ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>`
              : "";
          entries.push(
            `  <url><loc>${esc(`${origin}/articles/${encodeURIComponent(a.slug)}`)}</loc>${lastmod}</url>`,
          );
        }

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
        return new Response(xml, {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
