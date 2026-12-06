import { PERKS } from "@/game/perks";
import type { PerkId } from "@/game/types";
import { Button } from "@/components/ui/button";

interface PerkChoiceProps {
  options: PerkId[];
  onChoose: (perkId: PerkId) => void;
}

/** 点亮新展签后的成长时刻：选一项小本领，接下来的日子都能用。 */
export function PerkChoice({ options, onChoose }: PerkChoiceProps) {
  return (
    <section
      aria-label="学会一项小本领"
      data-testid="perk-choice"
      className="flex flex-col gap-2 rounded-card border-2 border-accent bg-paper p-3"
    >
      <h2 className="text-sm font-semibold text-ink">展签盖上了，阿满学会一项小本领</h2>
      <p className="text-xs leading-relaxed text-ink/75">选一项，这个暑假剩下的日子里都能用。</p>
      <div className="flex flex-col gap-2">
        {options.map((perkId) => {
          const perk = PERKS[perkId];
          return (
            <Button
              key={perkId}
              variant="outline"
              onClick={() => onChoose(perkId)}
              data-testid={`perk-${perkId}`}
              className="h-auto flex-col items-start gap-1 whitespace-normal py-2 text-left"
            >
              <span className="text-sm font-semibold text-ink">{perk.name}</span>
              <span className="text-xs font-normal text-ink/75">{perk.line}</span>
            </Button>
          );
        })}
      </div>
    </section>
  );
}
