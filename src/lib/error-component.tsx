import type { ErrorComponentProps } from "@tanstack/react-router";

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
        <svg
          viewBox="0 0 24 24"
          className="size-10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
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
