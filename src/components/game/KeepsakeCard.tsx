import { useEffect, useRef, useState } from "react";
import { keepsakeFileName, renderKeepsake } from "@/game/keepsake";
import type { GameState } from "@/game/types";
import { Button } from "@/components/ui/button";

type Status = "idle" | "working" | "done" | "failed";

interface KeepsakeCardProps {
  state: GameState;
  runSeed: string;
  level: number;
  title: string;
}

/** 结算页的纪念卡：把这一局画成一张图，本地生成、一键保存。 */
export function KeepsakeCard({ state, runSeed, level, title }: KeepsakeCardProps) {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const onSave = async () => {
    if (status === "working") return;
    setStatus("working");
    try {
      const blob = await renderKeepsake(state, { runSeed, level, title });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = keepsakeFileName(runSeed);
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      setStatus("done");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <section
      aria-label="纪念卡"
      data-testid="keepsake-section"
      className="flex flex-col gap-2 rounded-card border-2 border-outline bg-card p-3"
    >
      <h2 className="text-sm font-semibold text-ink">把这一局存成纪念卡</h2>
      <p className="text-xs leading-relaxed text-ink/75">
        一张竖版图片，阿满、展品和展签都在上面，存下来就能直接发出去。
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={onSave}
          disabled={status === "working"}
          data-testid="keepsake-save"
          className="sm:h-9 sm:px-3 sm:text-xs"
        >
          {status === "working" ? "正在画…" : status === "done" ? "再存一张" : "保存纪念卡"}
        </Button>
        {status === "done" ? (
          <span data-testid="keepsake-saved" className="text-xs text-ink/75">
            已经存到下载文件夹。
          </span>
        ) : null}
        {status === "failed" ? (
          <span data-testid="keepsake-failed" className="text-xs text-ink/75">
            这台设备暂时画不出图片，不影响继续玩。
          </span>
        ) : null}
      </div>
    </section>
  );
}
