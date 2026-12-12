'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Loader2,
  Split,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { FullRecipeResponse, GeneratedMealIdea } from '@/lib/types';

interface MealIdeaCardProps {
  meal: GeneratedMealIdea;
  onRate: (meal: GeneratedMealIdea, rating: 'up' | 'down') => Promise<void>;
  onMarkCooked: (meal: GeneratedMealIdea) => Promise<void>;
  onExpandRecipe: (meal: GeneratedMealIdea) => Promise<FullRecipeResponse | null>;
  onRemove?: (mealId: string) => Promise<void>;
}

const MEAL_TYPE_TEXT: Record<GeneratedMealIdea['mealType'], string> = {
  breakfast: 'Breakfast',
  snack: 'Snack',
  full_meal: 'Full Meal',
};

export function MealIdeaCard({
  meal,
  onRate,
  onMarkCooked,
  onExpandRecipe,
  onRemove,
}: MealIdeaCardProps) {
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [loadingRecipe, setLoadingRecipe] = useState(false);
  const [recipeError, setRecipeError] = useState<string | null>(null);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [actionBusy, setActionBusy] = useState(false);

  const handleToggleRecipe = async () => {
    if (recipeOpen) {
      setRecipeOpen(false);
      return;
    }

    if (meal.hasFullRecipe && meal.fullRecipeSteps.length > 0) {
      setRecipeOpen(true);
      return;
    }

    setRecipeError(null);
    setLoadingRecipe(true);
    try {
      const result = await onExpandRecipe(meal);
      if (result) {
        setRecipeOpen(true);
      }
    } catch (err) {
      setRecipeError(
        err instanceof Error ? err.message : 'Unable to load full recipe right now.'
      );
    } finally {
      setLoadingRecipe(false);
    }
  };

  const handleRateClick = async (rating: 'up' | 'down') => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await onRate(meal, rating);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCookedClick = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await onMarkCooked(meal);
    } finally {
      setActionBusy(false);
    }
  };

  const isDownvoted = meal.rating === 'down';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: isDownvoted ? 0.58 : 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="bg-white border border-[#E4E3DC] rounded-3xl p-6 sm:p-7 space-y-5"
    >
      {/* Optional quiet resurfaced-favorite kicker */}
      {meal.isResurfacedFavorite && (
        <p className="text-xs font-medium text-[#1E5631]">
          {meal.resurfacedNote || 'Revisit a favorite · Your household loved this before'}
        </p>
      )}

      {/* Title & Clean Unboxed Metadata */}
      <div className="space-y-2">
        <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1C211D] leading-snug">
          {meal.title}
        </h3>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5C655E] tabular-nums">
          <span>~{meal.prepTimeMinutes} min</span>
          <span aria-hidden="true">·</span>
          <span>
            {meal.servings} {meal.servings === 1 ? 'serving' : 'servings'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{MEAL_TYPE_TEXT[meal.mealType]}</span>
          {meal.nutritionalHighlights.map((highlight) => (
            <React.Fragment key={highlight}>
              <span aria-hidden="true">·</span>
              <span className="text-[#1E5631] font-medium">{highlight}</span>
            </React.Fragment>
          ))}
          {meal.cookedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Cooked {meal.cookedCount} {meal.cookedCount === 1 ? 'time' : 'times'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Brief Enticing Description */}
      <p className="text-sm sm:text-[15px] text-[#3B423D] leading-relaxed">{meal.description}</p>

      {/* Scaled Rough Ingredient Combination (Light Inspiration) */}
      {meal.roughIngredients.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#5C655E]">
            Scaled for {meal.dinerNames.length > 0 ? meal.dinerNames.join(', ') : `${meal.servings} people`}
          </p>
          <p className="text-sm text-[#1C211D] leading-relaxed">
            {meal.roughIngredients.join(' · ')}
          </p>
        </div>
      )}

      {/* Compromise & Smart Swap Tips (only when tastes differ) */}
      {meal.compromiseTips.length > 0 && (
        <div className="rounded-2xl bg-[#F4F7F4] border border-[#DCE5DD] px-4 py-3 space-y-1.5">
          {meal.compromiseTips.map((tip, i) => (
            <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1C211D]">
              <Split className="w-4 h-4 text-[#1E5631] shrink-0 mt-0.5" />
              <span className="leading-snug">
                <strong className="font-semibold text-[#1E5631]">Smart swap: </strong>
                {tip}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Clean Inline Celiac Alerts (ONLY when hidden-gluten / cross-contamination risk exists) */}
      {meal.celiacAlerts.length > 0 && (
        <div className="space-y-1.5">
          {meal.celiacAlerts.map((alert, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 rounded-xl bg-[#FEF9F0] border border-[#F0D9B5] px-3.5 py-2.5 text-xs text-[#92400E]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <span className="leading-snug font-medium">{alert}</span>
            </div>
          ))}
        </div>
      )}

      {/* Action Row: Show Full Recipe + Feedback + Cooked */}
      <div className="pt-3 border-t border-[#ECEBE4] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleToggleRecipe}
          disabled={loadingRecipe}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] hover:border-[#1E5631] text-xs sm:text-sm font-semibold text-[#1C211D] transition-colors whitespace-nowrap"
        >
          {loadingRecipe ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#1E5631]" />
              Writing recipe...
            </>
          ) : recipeOpen ? (
            <>
              Hide Full Recipe
              <ChevronUp className="w-4 h-4 text-[#5C655E]" />
            </>
          ) : (
            <>
              Show Full Recipe
              <ChevronDown className="w-4 h-4 text-[#5C655E]" />
            </>
          )}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={actionBusy}
            onClick={handleCookedClick}
            title="Mark as cooked today"
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
              meal.cookedCount > 0
                ? 'border-[#C6DBC9] bg-[#EDF3EE] text-[#1E5631]'
                : 'border-[#E4E3DC] bg-white text-[#5C655E] hover:text-[#1C211D] hover:bg-[#FAF9F6]'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            <span>{meal.cookedCount > 0 ? 'Cooked' : 'Made This'}</span>
          </button>

          <button
            type="button"
            disabled={actionBusy}
            onClick={() => handleRateClick('up')}
            aria-label="Thumbs up and save to Favorites"
            title="Love it (Saves to Favorites)"
            className={`min-h-[44px] min-w-[44px] px-3 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors ${
              meal.rating === 'up' || meal.isFavorite
                ? 'border-[#1E5631] bg-[#1E5631] text-white'
                : 'border-[#E4E3DC] bg-white text-[#5C655E] hover:text-[#1E5631] hover:border-[#1E5631]'
            }`}
          >
            <ThumbsUp className="w-4 h-4" />
            <span className="hidden sm:inline">
              {meal.rating === 'up' || meal.isFavorite ? 'Saved' : 'Like'}
            </span>
          </button>

          <button
            type="button"
            disabled={actionBusy}
            onClick={() => handleRateClick('down')}
            aria-label="Thumbs down"
            title="Not for us (AI will learn to avoid)"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
              meal.rating === 'down'
                ? 'border-[#B9382C] bg-[#B9382C] text-white'
                : 'border-[#E4E3DC] bg-white text-[#5C655E] hover:text-[#B9382C] hover:border-[#B9382C]'
            }`}
          >
            <ThumbsDown className="w-4 h-4" />
          </button>

          {onRemove && meal.savedMealId && (
            <button
              type="button"
              onClick={() => onRemove(meal.savedMealId!)}
              aria-label="Remove from favorites"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E3DC] bg-white text-[#5C655E] hover:text-[#B9382C] hover:border-[#B9382C] transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {recipeError && (
        <p className="text-xs text-[#B9382C]" role="alert">
          {recipeError}
        </p>
      )}

      {/* On-Demand Expanded Full Recipe */}
      <AnimatePresence initial={false}>
        {recipeOpen && meal.fullRecipeSteps.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pt-5 border-t border-[#ECEBE4] space-y-6"
          >
            {/* Exact Scaled Ingredients with Kitchen Checkboxes */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-[#1C211D]">
                Ingredients ({meal.servings} {meal.servings === 1 ? 'serving' : 'servings'})
              </h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {meal.fullRecipeIngredients.map((item, idx) => {
                  const checked = Boolean(checkedIngredients[idx]);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="w-full text-left flex items-start gap-2.5 py-1.5 px-2 rounded-lg hover:bg-[#FAF9F6] transition-colors"
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'bg-[#1E5631] border-[#1E5631] text-white'
                              : 'border-[#C5C3B8] bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span
                          className={`text-sm leading-snug ${
                            checked ? 'line-through text-[#8A928C]' : 'text-[#1C211D]'
                          }`}
                        >
                          {item}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-[#1C211D]">Cooking Steps</h4>
              <ol className="space-y-3">
                {meal.fullRecipeSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[#2A302B] leading-relaxed">
                    <span className="w-6 h-6 rounded-lg bg-[#F2F1EC] text-[#1C211D] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {meal.fullRecipePrepNotes && (
              <p className="text-xs text-[#5C655E] pt-3 border-t border-[#ECEBE4] leading-relaxed">
                <strong className="font-semibold text-[#1C211D]">Kitchen note: </strong>
                {meal.fullRecipePrepNotes}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
