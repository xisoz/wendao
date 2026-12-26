import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

const FALLBACK_MESSAGE = "发生意外错误，请尝试刷新页面。";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <main
      className={
        "flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center " +
        "bg-paper text-ink"
      }
    >
      <span className="text-cinnabar" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="font-serif text-xl">页面出错了</h1>
      <p className="max-w-md text-sm break-words text-ink-soft">
        {errorMessage(error)}
      </p>
      <button
        type="button"
        className="wd-btn wd-btn-ghost"
        onClick={() => window.location.reload()}
      >
        刷新页面
      </button>
    </main>
  );
}
