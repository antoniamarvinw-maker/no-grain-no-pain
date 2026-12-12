'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Search } from 'lucide-react';
import weekendFeastImg from '@/src/assets/images/meal_weekend_feast_1796975869277.jpg';
import { useFirebase } from './FirebaseProvider';
import { MealIdeaCard } from './MealIdeaCard';
import {
  markMealCooked,
  removeSavedMeal,
  saveMealFullRecipe,
  saveMealRating,
} from '@/lib/household-service';
import { FullRecipeResponse, GeneratedMealIdea, MealType } from '@/lib/types';

interface FavoritesViewProps {
  onGoToGenerator: () => void;
}

export function FavoritesView({ onGoToGenerator }: FavoritesViewProps) {
  const { user, householdId, savedMeals } = useFirebase();
  const [filterType, setFilterType] = useState<'all' | MealType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [imgError, setImgError] = useState(false);

  const favorites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedMeals
      .filter((m) => m.isFavorite && m.rating === 'up')
      .filter((m) => (filterType === 'all' ? true : m.mealType === filterType))
      .filter((m) => {
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.roughIngredients.some((ing) => ing.toLowerCase().includes(q))
        );
      });
  }, [savedMeals, filterType, searchQuery]);

  const toCardModel = (m: (typeof savedMeals)[number]): GeneratedMealIdea => ({
    ...m,
    savedMealId: m.id,
  });

  const handleRate = async (meal: GeneratedMealIdea, rating: 'up' | 'down') => {
    if (!householdId || !user) return;
    await saveMealRating(householdId, user.uid, meal, rating);
  };

  const handleMarkCooked = async (meal: GeneratedMealIdea) => {
    if (!householdId || !user) return;
    await markMealCooked(householdId, user.uid, meal);
  };

  const handleExpandRecipe = async (
    meal: GeneratedMealIdea
  ): Promise<FullRecipeResponse | null> => {
    if (!householdId || !user) return null;
    const res = await fetch('/api/meals/recipe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: meal.title,
        description: meal.description,
        servings: meal.servings,
        prepTimeMinutes: meal.prepTimeMinutes,
        dinerNames: meal.dinerNames,
        roughIngredients: meal.roughIngredients,
        compromiseTips: meal.compromiseTips,
        celiacAlerts: meal.celiacAlerts,
        nutritionalHighlights: meal.nutritionalHighlights,
      }),
    });
    const rawText = await res.text();
    let data: { error?: string; ingredients?: string[]; steps?: string[]; prepNotes?: string };
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(
        'The recipe service is temporarily busy. Please tap Show Full Recipe again in a few seconds.'
      );
    }
    if (!res.ok) {
      throw new Error(data.error || 'Could not expand recipe.');
    }
    const recipe: FullRecipeResponse = {
      ingredients: data.ingredients || [],
      steps: data.steps || [],
      prepNotes: data.prepNotes || '',
    };
    await saveMealFullRecipe(householdId, user.uid, meal, recipe);
    return recipe;
  };

  const handleRemove = async (mealId: string) => {
    if (!householdId) return;
    await removeSavedMeal(householdId, mealId);
  };

  const totalFavorites = savedMeals.filter((m) => m.isFavorite && m.rating === 'up').length;

  return (
    <div className="space-y-8">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold text-[#1C211D]">
            Household Favorites
          </h1>
          <p className="text-sm text-[#5C655E] tabular-nums">
            {totalFavorites === 0
              ? 'Proven gluten-free winners saved with a thumbs up.'
              : `${totalFavorites} proven gluten-free ${
                  totalFavorites === 1 ? 'winner' : 'winners'
                } saved across your household.`}
          </p>
        </div>

        {totalFavorites > 0 && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#5C655E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search favorites..."
                className="w-full sm:w-56 min-h-[42px] pl-9 pr-3.5 rounded-xl bg-white border border-[#E4E3DC] text-xs text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F2F1EC] rounded-xl">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'breakfast', label: 'Breakfast' },
                  { id: 'snack', label: 'Snack' },
                  { id: 'full_meal', label: 'Full Meal' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    filterType === tab.id
                      ? 'bg-white text-[#1C211D] shadow-xs'
                      : 'text-[#5C655E] hover:text-[#1C211D]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {totalFavorites === 0 ? (
        /* Warm Empty State */
        <div className="bg-white border border-[#E4E3DC] rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-5 relative min-h-[240px] bg-[#F2F1EC]">
              {!imgError ? (
                <Image
                  src={weekendFeastImg}
                  alt="Crispy gluten-free corn tortilla fish tacos with mango salsa and cabbage slaw"
                  fill
                  referrerPolicy="no-referrer"
                  sizes="(max-width: 768px) 100vw, 40vw"
                  className="object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-xs text-[#5C655E]">
                  Saved household favorites
                </div>
              )}
            </div>
            <div className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-center space-y-4">
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1C211D]">
                Your family&apos;s go-to meals will live here
              </h2>
              <p className="text-sm text-[#5C655E] leading-relaxed max-w-lg">
                Whenever a generated meal hits the spot, tap Thumbs Up. We&apos;ll store the meal
                along with its full recipe here—and gently resurface past favorites when it&apos;s
                time to bring them back into rotation.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onGoToGenerator}
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1E5631] text-white text-sm font-semibold hover:bg-[#164225] transition-colors whitespace-nowrap"
                >
                  Discover Meal Ideas
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : favorites.length === 0 ? (
        <div className="bg-white border border-[#E4E3DC] rounded-3xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[#1C211D]">No matching favorites</p>
          <p className="text-xs text-[#5C655E]">Try clearing your search or switching meal types.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {favorites.map((meal) => (
            <MealIdeaCard
              key={meal.id}
              meal={toCardModel(meal)}
              onRate={handleRate}
              onMarkCooked={handleMarkCooked}
              onExpandRecipe={handleExpandRecipe}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}
