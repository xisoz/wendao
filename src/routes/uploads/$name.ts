import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/uploads/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { readUpload } = await import("@/lib/site/upload");
        const f = await readUpload(params.name);
        if (!f) {
          return new Response("文件不存在", {
            status: 404,
            headers: { "content-type": "text/plain; charset=utf-8" },
          });
        }
        return new Response(new Uint8Array(f.buf), {
          headers: {
            "content-type": f.mime,
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
            "content-security-policy": "default-src 'none'",
          },
        });
      },
    },
  },
});
