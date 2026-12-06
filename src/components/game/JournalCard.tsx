import { journalLevel, nextUnlock, perkPoolForLevel } from "@/game/journal";
import { PERKS } from "@/game/perks";
import { RECIPES, RECIPE_ORDER } from "@/game/recipes";
import type { Journal } from "@/game/journal";
import { ExhibitImage } from "./ExhibitImage";
import { cn } from "@/lib/utils";

interface JournalCardProps {
  journal: Journal;
}

/** 开始页的「暑假手账」：跨局的成长记录，只增加期待，不制造压力。 */
export function JournalCard({ journal }: JournalCardProps) {
  const level = journalLevel(journal.exhibits);
  const unlock = nextUnlock(level.level);
  const pool = perkPoolForLevel(level.level);

  return (
    <section
      aria-label="暑假手账"
      data-testid="journal-card"
      className="flex flex-col gap-3 rounded-card border-2 border-outline bg-card p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h2 className="text-sm font-semibold text-ink">暑假手账</h2>
        <span className="text-xs text-outline">
          开张 {journal.runs} 次 · 累计 {journal.exhibits} 件展品
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <p data-testid="journal-level" className="text-sm font-semibold text-ink">
          Lv.{level.level} {level.title}
        </p>
        <div
          role="progressbar"
          aria-label="手账升级进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(level.ratio * 100)}
          className="h-2 w-full overflow-hidden rounded-full border border-outline/40 bg-ground"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${Math.round(level.ratio * 100)}%` }}
          />
        </div>
        <p data-testid="journal-next" className="text-xs text-ink/75">
          {level.toNext === null
            ? "已经是最高等级，暑假还长，接着捡。"
            : `再做 ${level.toNext} 件展品升到 Lv.${level.level + 1}。`}
        </p>
      </div>

      <ul className="grid list-none grid-cols-5 gap-2 p-0">
        {RECIPE_ORDER.map((recipeId) => {
          const count = journal.byRecipe[recipeId] ?? 0;
          const made = count > 0;
          return (
            <li
              key={recipeId}
              data-testid={`journal-exhibit-${recipeId}`}
              data-made={made ? "true" : "false"}
              className="flex flex-col items-center gap-1 text-center"
            >
              <ExhibitImage
                recipeId={recipeId}
                alt={RECIPES[recipeId].name}
                className={cn("h-12 w-12", !made && "opacity-35 grayscale")}
              />
              <span className="text-[11px] leading-tight text-ink/75">
                {made ? `${count} 件` : "没见过"}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="text-xs leading-relaxed text-ink/75">
        这个等级能学会：{pool.map((perk) => PERKS[perk].name).join("、")}。
        {unlock
          ? `Lv.${unlock.level} 还能学会${unlock.perks.map((perk) => `「${PERKS[perk].name}」`).join("")}。`
          : ""}
      </p>
    </section>
  );
}
