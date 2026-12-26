import { useEffect, useRef, useState } from "react";
import type { NameIdea } from "@/lib/naming/types";

export function PosterModal({
  idea,
  onClose,
}: {
  idea: NameIdea;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const urlRef = useRef<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setBusy(true);
    setErr("");
    const timer = window.setTimeout(async () => {
      try {
        const { renderNamePoster } = await import("@/lib/naming/poster");
        const blob = await renderNamePoster(idea, { customNote: note });
        if (!active) return;
        const nextUrl = URL.createObjectURL(blob);
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = nextUrl;
        setPreviewUrl(nextUrl);
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : "生成名帖失败，请重试。");
      } finally {
        if (active) setBusy(false);
      }
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [idea, note]);

  useEffect(
    () => () => {
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    },
    [],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="poster-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-paper-3 shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 id="poster-modal-title" className="font-serif text-lg">
            宣纸名帖 · {idea.full}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-sm text-ink-soft hover:bg-paper-2"
            onClick={onClose}
            aria-label="关闭名帖预览"
          >
            关闭
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="overflow-hidden rounded-xl border border-line bg-paper">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`${idea.full}宣纸名帖预览`}
                className="block h-auto w-full"
              />
            ) : (
              <div className="flex aspect-[2/3] items-center justify-center text-sm text-muted">
                {err || "正在绘制宣纸名帖…"}
              </div>
            )}
          </div>
          {err ? (
            <p className="mt-2 text-xs text-cinnabar" role="alert">
              {err}
            </p>
          ) : null}

          <div className="mt-4">
            <label htmlFor="poster-custom-note" className="mb-1.5 block text-xs font-medium text-ink-soft">
              {idea.kind === "baby" ? "父母寄语（选填，印在名帖下方）" : "品牌注记（选填，印在名帖下方）"}
            </label>
            <input
              id="poster-custom-note"
              type="text"
              maxLength={40}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={idea.kind === "baby" ? "例如：愿一生清和自在" : "例如：器物有光，长久相伴"}
              className="h-11 w-full rounded-sm border border-line bg-paper px-3 text-sm text-ink"
            />
          </div>
        </div>

        <div className="flex gap-2 border-t border-line bg-paper-3 px-5 py-3">
          {previewUrl ? (
            <a
              href={previewUrl}
              download={`问道名帖-${idea.full}.png`}
              className="flex min-h-11 flex-1 items-center justify-center rounded-sm bg-cinnabar px-4 text-sm font-medium text-cinnabar-ink"
            >
              {busy ? "更新中…" : "下载高清名帖（PNG）"}
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="min-h-11 flex-1 rounded-sm bg-cinnabar px-4 text-sm font-medium text-cinnabar-ink opacity-50"
            >
              正在生成…
            </button>
          )}
          <button
            type="button"
            className="min-h-11 rounded-sm border border-line bg-paper px-4 text-sm text-ink"
            onClick={onClose}
          >
            返回
          </button>
        </div>
      </div>
    </div>
  );
}
