import { createFileRoute } from "@tanstack/react-router";
import { Home } from "@/components/naming/home";
import { fetchArticleList } from "@/lib/site/server-fns";

const TITLE = "问道 · 取名、八字、六爻、黄历与传统文化";
const DESCRIPTION =
  "取名、八字、六爻、黄历与命理文章：按生辰八字、五行喜用、音律与康熙笔画起名，先把依据写在纸上。";

export const Route = createFileRoute("/")({
  loader: () => fetchArticleList({ data: { page: 1 } }).catch(() => null),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:image", content: "/og.jpg" },
    ],
  }),
  component: HomeRoute,
});

function HomeRoute() {
  const data = Route.useLoaderData();
  return <Home articles={data ? data.items : null} />;
}
