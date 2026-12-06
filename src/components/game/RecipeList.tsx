import { ACTIVITY_LABELS, RECIPES, RECIPE_ORDER, WISH_LABELS } from "@/game/recipes";
import { canCraft } from "@/game/rules";
import { forkReminder } from "@/game/rules";
import { gapLabel, recipeGap } from "@/game/gaps";
import type { GameState, RecipeId } from "@/game/types";
import { Button } from "@/components/ui/button";
import { ExhibitImage } from "./ExhibitImage";

interface RecipeListProps {
  state: GameState;
  onCraft: (recipeId: RecipeId) => void;
  craftingEnabled: boolean;
}

/** 配方面板：所有配方一开始可查阅，显示已持有/所需数量，缺卡时禁用合成。 */
export function RecipeList({ state, onCraft, craftingEnabled }: RecipeListProps) {
  const reminder = forkReminder(state);
  return (
    <ul className="flex list-none flex-col gap-2 p-0">
      {RECIPE_ORDER.map((recipeId) => {
        const recipe = RECIPES[recipeId];
        const ok = canCraft(state.hand, recipeId);
        const isReminder = reminder?.craftRecipeId === recipeId;
        return (
          <li
            key={recipeId}
            data-testid={`recipe-${recipeId}`}
            className={[
              "flex items-center gap-3 rounded-card border-2 bg-card p-2",
              isReminder ? "border-accent" : "border-outline",
            ].join(" ")}
          >
            <ExhibitImage
              recipeId={recipeId}
              alt={recipe.name}
              className="h-12 w-12 shrink-0"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-semibold text-ink">{recipe.name}</span>
                <span
                  data-testid={`wish-${recipeId}`}
                  className="rounded-card border border-bag/50 px-1.5 py-0.5 text-[11px] leading-none text-ink/70"
                >
                  {WISH_LABELS[recipe.wish]}
                </span>
              </div>
              <span className="text-xs text-ink/75">{recipe.template}</span>
              <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-outline">
                {Object.entries(recipe.cost).map(([type, need]) => {
                  const have = state.hand.filter((card) => card.type === type).length;
                  return (
                    <span key={type} data-testid={`cost-${recipeId}-${type}`}>
                      {ACTIVITY_LABELS[type as keyof typeof ACTIVITY_LABELS]} {have}/{need}
                    </span>
                  );
                })}
              </span>
              <span
                data-testid={`gap-${recipeId}`}
                className={ok ? "text-xs font-medium text-ink/75" : "text-xs text-outline"}
              >
                {ok ? "材料齐了，可以做成" : gapLabel(recipeGap(state.hand, recipeId))}
              </span>
            </div>
            <Button
              size="sm"
              variant={ok ? "default" : "outline"}
              disabled={!ok || !craftingEnabled}
              onClick={() => onCraft(recipeId)}
              data-testid={`craft-${recipeId}`}
            >
              做成
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
