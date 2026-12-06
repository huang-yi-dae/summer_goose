import { journalLevel, type Journal, type RunRecord } from "@/game/journal";
import { PERKS } from "@/game/perks";
import { RECIPES } from "@/game/recipes";

interface JournalGainProps {
  journal: Journal;
  record: RunRecord;
}

/** 结算页的「本局成长」：这一局给手账添了什么，下一局能多学会什么。 */
export function JournalGain({ journal, record }: JournalGainProps) {
  const level = journalLevel(journal.exhibits);
  const names = record.newRecipes.map((recipeId) => `《${RECIPES[recipeId].name}》`).join("、");

  return (
    <section
      aria-label="本局成长"
      data-testid="journal-gain"
      className="flex flex-col gap-2 rounded-card border-2 border-outline bg-card p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h2 className="text-sm font-semibold text-ink">本局成长</h2>
        <span data-testid="journal-gain-level" className="text-xs text-ink/75">
          Lv.{level.level} {level.title}
        </span>
      </div>

      <p data-testid="journal-gain-line" className="text-xs leading-relaxed text-ink/85">
        {record.gained > 0
          ? `手账添了 ${record.gained} 件展品。`
          : "这一局没做成展品，手账也照样翻过一页。"}
        {names ? `第一次做出${names}。` : ""}
        {record.newBest ? "刷新了单局最多的纪录。" : ""}
      </p>

      {record.leveledUp ? (
        <p data-testid="journal-levelup" className="text-xs font-medium text-ink">
          升到 Lv.{record.levelAfter}：{level.title}。
          {record.unlockedPerks.length > 0
            ? `下一局起可以学会${record.unlockedPerks
                .map((perk) => `「${PERKS[perk].name}」`)
                .join("")}。`
            : ""}
        </p>
      ) : null}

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

      <p className="text-xs text-ink/75">
        {level.toNext === null
          ? "已经是最高等级，暑假还长，接着捡。"
          : `再做 ${level.toNext} 件展品升到 Lv.${level.level + 1}。`}
      </p>
    </section>
  );
}
