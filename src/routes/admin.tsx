import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/chrome";
import { AdminApp } from "@/components/site/admin";

function parseEditParam(value: unknown): string | undefined {
  const s = typeof value === "number" && Number.isInteger(value) ? String(value) : value;
  if (typeof s !== "string") return undefined;
  if (s === "new") return "new";
  if (/^[1-9]\d{0,9}$/.test(s) && Number(s) <= 2_147_483_647) return s;
  return undefined;
}

export const Route = createFileRoute("/admin")({
  validateSearch: (s: Record<string, unknown>): { edit?: string } => {
    const edit = parseEditParam(s.edit);
    return edit ? { edit } : {};
  },
  head: () => ({ meta: [{ title: "后台 · 问道" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { edit } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SiteShell wide>
      <AdminApp
        edit={edit}
        onEdit={(v, replace = false) => navigate({ search: v ? { edit: v } : {}, replace })}
      />
    </SiteShell>
  );
}
