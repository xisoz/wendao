import { createFileRoute } from "@tanstack/react-router";
import { Studio, type Tab } from "@/components/naming/studio";

const VALID_TABS = new Set<string>(["eval", "chart", "lex", "saved"]);
const TITLE = "取名与八字 · 问道";
const DESCRIPTION = "按生辰八字、五行喜用、音律、康熙笔画与真实典籍出处取名、测名对比与排盘，支持生成宣纸名帖。";

export const Route = createFileRoute("/name")({
  validateSearch: (s: Record<string, unknown>): { tab?: "eval" | "chart" | "lex" | "saved" } =>
    typeof s.tab === "string" && VALID_TABS.has(s.tab)
      ? { tab: s.tab as "eval" | "chart" | "lex" | "saved" }
      : {},
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: NameRoute,
});

function NameRoute() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const handleTabChange = (next: Tab) => {
    navigate({ search: next === "name" ? {} : { tab: next }, replace: true });
  };
  return <Studio initialTab={tab ?? "name"} onTabChange={handleTabChange} />;
}
