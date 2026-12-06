import { PERKS } from "@/game/perks";
import type { GameState } from "@/game/types";

interface PerkRowProps {
  state: GameState;
}

/** 已学会的小本领，一行小标签；没学会任何本领时不占位置。 */
export function PerkRow({ state }: PerkRowProps) {
  if (state.perks.length === 0) return null;
  return (
    <ul
      aria-label="已学会的小本领"
      data-testid="perk-row"
      className="flex list-none flex-wrap gap-2 p-0"
    >
      {state.perks.map((perkId) => (
        <li
          key={perkId}
          className="rounded-card border border-bag/60 bg-card px-2 py-1 text-xs text-ink"
        >
          {PERKS[perkId].name}
        </li>
      ))}
    </ul>
  );
}
