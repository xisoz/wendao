import { createRouter, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/chrome";
import { AppErrorComponent } from "@/lib/error-component";
import { routeTree } from "./routeTree.gen";

function GlobalNotFound() {
  return (
    <SiteShell>
      <section className="mx-auto mt-14 max-w-md rounded-2xl border border-line bg-paper-3 p-8 text-center">
        <p className="font-serif text-5xl text-cinnabar" aria-hidden="true">
          404
        </p>
        <h1 className="mt-4 font-serif text-2xl">页面未找到</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">
          你要找的页面不存在，可能已移动或地址有误。
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/" className="wd-btn wd-btn-cin">
            返回首页
          </Link>
          <Link to="/name" className="wd-btn wd-btn-ghost">
            去取名
          </Link>
          <Link to="/articles" className="wd-btn wd-btn-ghost">
            看文章
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}

export function getRouter() {
  return createRouter({
    routeTree,
    defaultErrorComponent: AppErrorComponent,
    defaultNotFoundComponent: GlobalNotFound,
  });
}
