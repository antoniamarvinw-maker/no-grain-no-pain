'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Check,
  Clock,
  Coffee,
  Cookie,
  RefreshCw,
  Utensils,
} from 'lucide-react';
import weeknightBowlImg from '@/src/assets/images/meal_weeknight_bowl_1796975865778.jpg';
import quickFreshImg from '@/src/assets/images/meal_quick_fresh_1796975864643.jpg';
import { useFirebase } from './FirebaseProvider';
import { MealIdeaCard } from './MealIdeaCard';
import {
  markMealCooked,
  recordRecentMealTitles,
  saveMealFullRecipe,
  saveMealRating,
} from '@/lib/household-service';
import {
  EffortLevel,
  FullRecipeResponse,
  GeneratedMealIdea,
  getAvatarColorMeta,
  MealType,
} from '@/lib/types';

async function readJsonSafely(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(
        'The meal planner timed out or is temporarily busy. Please tap again in a few seconds.'
      );
    }
    throw new Error('The server returned an unexpected response. Please try again.');
  }
}

export function MealGeneratorView() {
  const { user, household, householdId, members, savedMeals } = useFirebase();
  const [customSelectedIds, setCustomSelectedIds] = useState<string[] | null>(null);
  const [mealType, setMealType] = useState<MealType>('full_meal');
  const [effortLevel, setEffortLevel] = useState<EffortLevel>('weeknight');
  const [cravingNote, setCravingNote] = useState('');
  const [ideas, setIdeas] = useState<GeneratedMealIdea[]>([]);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [bowlImgError, setBowlImgError] = useState(false);
  const [wrapsImgError, setWrapsImgError] = useState(false);

  const selectedIds = useMemo(() => {
    if (members.length === 0) return [];
    if (customSelectedIds === null) return members.map((m) => m.id);
    const validSet = new Set(members.map((m) => m.id));
    const filtered = customSelectedIds.filter((id) => validSet.has(id));
    return filtered.length > 0 ? filtered : [members[0].id];
  }, [members, customSelectedIds]);

  const selectedMembers = useMemo(
    () => members.filter((m) => selectedIds.includes(m.id)),
    [members, selectedIds]
  );

  const combinedGoals = useMemo(
    () => Array.from(new Set(selectedMembers.flatMap((m) => m.goals))),
    [selectedMembers]
  );

  const toggleMember = (id: string) => {
    const current = selectedIds;
    if (current.includes(id)) {
      if (current.length === 1) return;
      setCustomSelectedIds(current.filter((x) => x !== id));
    } else {
      setCustomSelectedIds([...current, id]);
    }
  };

  const selectAllMembers = () => {
    setCustomSelectedIds(members.map((m) => m.id));
  };

  const handleGenerate = async (override?: { mealType?: MealType; effortLevel?: EffortLevel }) => {
    if (!household || !householdId || selectedMembers.length === 0 || generating) return;
    const activeMealType = override?.mealType ?? mealType;
    const activeEffort = override?.effortLevel ?? effortLevel;

    if (override?.mealType) setMealType(override.mealType);
    if (override?.effortLevel) setEffortLevel(override.effortLevel);

    setGenError(null);
    setGenerating(true);

    try {
      const dislikedMealTitles = savedMeals
        .filter((m) => m.rating === 'down')
        .map((m) => m.title)
        .slice(0, 15);

      const favoriteMeals = savedMeals
        .filter((m) => m.isFavorite && m.rating === 'up')
        .map((m) => ({
          id: m.id,
          title: m.title,
          mealType: m.mealType,
          lastCookedAt: m.lastCookedAt,
          cookedCount: m.cookedCount,
        }));

      const res = await fetch('/api/meals/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          members: selectedMembers.map((m) => ({
            id: m.id,
            name: m.name,
            roleLabel: m.roleLabel,
            goals: m.goals,
            dietaryNotes: m.dietaryNotes,
            likedIngredients: m.likedIngredients,
            dislikedIngredients: m.dislikedIngredients,
            lovedItems: m.lovedItems,
            okayItems: m.okayItems,
            hatedItems: m.hatedItems,
          })),
          mealType: activeMealType,
          effortLevel: activeEffort,
          cravingNote,
          recentMealTitles: household.recentMealTitles || [],
          dislikedMealTitles,
          favoriteMeals,
        }),
      });

      const data = await readJsonSafely(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate meal ideas right now.');
      }

      const generatedIdeas: GeneratedMealIdea[] = (data.ideas || []).map(
        (idea: GeneratedMealIdea) => {
          // If AI resurfaced a saved favorite, hydrate its full recipe & cooked stats from Firestore
          if (idea.savedMealId) {
            const existingFav = savedMeals.find((s) => s.id === idea.savedMealId);
            if (existingFav) {
              return {
                ...idea,
                cookedCount: existingFav.cookedCount,
                lastCookedAt: existingFav.lastCookedAt,
                hasFullRecipe: existingFav.hasFullRecipe,
                fullRecipeIngredients: existingFav.fullRecipeIngredients,
                fullRecipeSteps: existingFav.fullRecipeSteps,
                fullRecipePrepNotes: existingFav.fullRecipePrepNotes,
                rating: existingFav.rating,
                isFavorite: existingFav.isFavorite,
              };
            }
          }
          return idea;
        }
      );

      setIdeas(generatedIdeas);

      // Persist generated titles so future runs across all devices avoid repeats
      const newTitles = generatedIdeas.map((i) => i.title);
      if (newTitles.length > 0) {
        recordRecentMealTitles(householdId, household.recentMealTitles || [], newTitles).catch(
          (err) => console.error('Failed to record recent meal titles:', err)
        );
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate meal ideas.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRate = async (meal: GeneratedMealIdea, rating: 'up' | 'down') => {
    if (!householdId || !user) return;
    const savedId = await saveMealRating(householdId, user.uid, meal, rating);
    setIdeas((prev) =>
      prev.map((item) =>
        item.id === meal.id
          ? {
              ...item,
              savedMealId: savedId,
              rating,
              isFavorite: rating === 'up',
            }
          : item
      )
    );
  };

  const handleMarkCooked = async (meal: GeneratedMealIdea) => {
    if (!householdId || !user) return;
    const savedId = await markMealCooked(householdId, user.uid, meal);
    const nowIso = new Date().toISOString();
    setIdeas((prev) =>
      prev.map((item) =>
        item.id === meal.id
          ? {
              ...item,
              savedMealId: savedId,
              cookedCount: (item.cookedCount || 0) + 1,
              lastCookedAt: nowIso,
            }
          : item
      )
    );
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

    const data = await readJsonSafely(res);
    if (!res.ok) {
      throw new Error(data.error || 'Could not load full recipe.');
    }

    const recipe: FullRecipeResponse = {
      ingredients: data.ingredients || [],
      steps: data.steps || [],
      prepNotes: data.prepNotes || '',
    };

    // If the meal is already saved (e.g., favorited or cooked), persist the recipe right away
    let savedId = meal.savedMealId;
    if (meal.savedMealId) {
      savedId = await saveMealFullRecipe(householdId, user.uid, meal, recipe);
    }

    setIdeas((prev) =>
      prev.map((item) =>
        item.id === meal.id
          ? {
              ...item,
              savedMealId: savedId,
              hasFullRecipe: true,
              fullRecipeIngredients: recipe.ingredients,
              fullRecipeSteps: recipe.steps,
              fullRecipePrepNotes: recipe.prepNotes,
            }
          : item
      )
    );

    return recipe;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Column: Fast One-Handed Generator Configurator */}
      <section className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E4E3DC] rounded-3xl p-6 space-y-6">
        <div className="space-y-1">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1C211D]">
            What&apos;s on the table?
          </h1>
          <p className="text-xs text-[#5C655E]">
            100% celiac-safe ideas tailored to who is eating right now.
          </p>
        </div>

        {/* 1. Who is eating */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1C211D]">
              Who is eating ({selectedMembers.length})
            </span>
            {members.length > 1 && selectedIds.length < members.length && (
              <button
                type="button"
                onClick={selectAllMembers}
                className="text-xs font-medium text-[#1E5631] hover:underline"
              >
                Select all
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {members.map((member) => {
              const selected = selectedIds.includes(member.id);
              const color = getAvatarColorMeta(member.avatarColor);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => toggleMember(member.id)}
                  className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all whitespace-nowrap ${
                    selected
                      ? 'bg-[#1C211D] text-white border-[#1C211D]'
                      : 'bg-[#FAF9F6] text-[#5C655E] border-[#E4E3DC] hover:border-[#B7B6AC]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md text-[11px] font-semibold flex items-center justify-center ${
                      selected ? 'bg-white/20 text-white' : `${color.bg} ${color.text}`
                    }`}
                  >
                    {selected ? <Check className="w-3 h-3" /> : member.name.charAt(0).toUpperCase()}
                  </span>
                  <span>{member.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Meal size / type */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#1C211D]">Meal Type</span>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F2F1EC] rounded-2xl">
            {(
              [
                { id: 'breakfast', label: 'Breakfast', Icon: Coffee },
                { id: 'snack', label: 'Snack', Icon: Cookie },
                { id: 'full_meal', label: 'Full Meal', Icon: Utensils },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = mealType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMealType(id)}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1C211D] shadow-xs'
                      : 'text-[#5C655E] hover:text-[#1C211D]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Time & effort */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#1C211D]">Time &amp; Effort</span>
          <div className="grid grid-cols-1 gap-2">
            {(
              [
                { id: 'quick', label: 'Quick / No-Cook', detail: 'Under 10–15 mins' },
                { id: 'weeknight', label: 'Everyday Weeknight', detail: '~30 mins, simple prep' },
                { id: 'weekend', label: 'Weekend / More Effort', detail: '45+ mins, rewarding' },
              ] as const
            ).map((opt) => {
              const active = effortLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEffortLevel(opt.id)}
                  className={`min-h-[46px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                    active
                      ? 'border-[#1E5631] bg-[#EDF3EE]/70 text-[#1C211D]'
                      : 'border-[#E4E3DC] bg-[#FAF9F6] text-[#5C655E] hover:border-[#C5C3B8]'
                  }`}
                >
                  <span className="text-xs font-semibold text-[#1C211D]">{opt.label}</span>
                  <span className="text-[11px] text-[#5C655E] whitespace-nowrap tabular-nums">
                    {opt.detail}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Kitchen Note */}
        <div className="space-y-1.5">
          <label htmlFor="craving-note" className="block text-xs font-semibold text-[#1C211D]">
            In the fridge or craving? (optional)
          </label>
          <input
            id="craving-note"
            type="text"
            maxLength={140}
            value={cravingNote}
            onChange={(e) => setCravingNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleGenerate();
              }
            }}
            placeholder="e.g., use up zucchini, warm & cozy"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-xs text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
          />
        </div>

        {/* Active Alignment Summary (Clean unboxed metadata) */}
        <div className="pt-2 border-t border-[#ECEBE4] text-xs text-[#5C655E] leading-relaxed">
          <span className="font-semibold text-[#1E5631]">Active guardrails: </span>
          <span>
            Strictly Gluten-Free
            {combinedGoals.length > 0 ? ` · ${combinedGoals.join(' · ')}` : ''}
          </span>
        </div>

        {/* Primary Generate CTA */}
        <button
          type="button"
          onClick={() => handleGenerate()}
          disabled={generating || selectedMembers.length === 0}
          className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#1E5631] hover:bg-[#164225] active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center justify-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
          <span>{generating ? 'Composing celiac-safe ideas...' : 'Generate Meal Ideas'}</span>
        </button>

        {genError && (
          <p className="text-xs text-[#B9382C]" role="alert">
            {genError}
          </p>
        )}
      </section>

      {/* Right Column: Light Meal Inspiration Feed */}
      <section className="lg:col-span-8 space-y-6">
        {generating ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs text-[#5C655E]">
              <span>
                Aligning tastes and goals for{' '}
                <strong className="text-[#1C211D]">
                  {selectedMembers.map((m) => m.name).join(', ')}
                </strong>
                ...
              </span>
            </div>
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white border border-[#E4E3DC] rounded-3xl p-7 space-y-4 animate-pulse"
              >
                <div className="h-7 w-2/3 rounded-lg bg-[#F2F1EC]" />
                <div className="h-3.5 w-1/2 rounded-lg bg-[#F2F1EC]" />
                <div className="h-12 w-full rounded-lg bg-[#F2F1EC]" />
                <div className="h-10 w-1/3 rounded-xl bg-[#F2F1EC]" />
              </div>
            ))}
          </div>
        ) : ideas.length > 0 ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[#1C211D]">
                  Fresh Ideas for {selectedMembers.map((m) => m.name).join(' & ')}
                </h2>
                <p className="text-xs text-[#5C655E] mt-0.5">
                  Tap Show Full Recipe only on the dish you want to cook · Thumbs up saves to
                  Favorites
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleGenerate()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#E4E3DC] hover:border-[#1E5631] text-xs font-semibold text-[#1C211D] transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#1E5631]" />
                3 New Ideas
              </button>
            </div>

            <div className="space-y-5">
              {ideas.map((idea) => (
                <MealIdeaCard
                  key={idea.id}
                  meal={idea}
                  onRate={handleRate}
                  onMarkCooked={handleMarkCooked}
                  onExpandRecipe={handleExpandRecipe}
                />
              ))}
            </div>
          </div>
        ) : (
          /* Editorial Ready State */
          <div className="space-y-6">
            <div className="bg-white border border-[#E4E3DC] rounded-3xl overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-2">
                <div className="relative min-h-[220px] bg-[#F2F1EC]">
                  {!bowlImgError ? (
                    <Image
                      src={weeknightBowlImg}
                      alt="Golden gluten-free Thai coconut curry bowl with jasmine rice and fresh herbs"
                      fill
                      referrerPolicy="no-referrer"
                      sizes="(max-width: 640px) 100vw, 33vw"
                      className="object-cover"
                      onError={() => setBowlImgError(true)}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 text-xs text-[#5C655E]">
                      Weeknight bowls
                    </div>
                  )}
                </div>
                <div className="p-6 sm:p-8 flex flex-col justify-between space-y-5">
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[#1E5631]">Ready in your kitchen</p>
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1C211D] leading-snug">
                      Pick who is eating and get three light, celiac-safe ideas.
                    </h2>
                    <p className="text-sm text-[#5C655E] leading-relaxed">
                      Every suggestion balances active goals across selected diners and includes
                      simple separation tips whenever tastes conflict.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleGenerate({ mealType: 'full_meal', effortLevel: 'weeknight' })
                      }
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#1E5631] text-white text-xs font-semibold hover:bg-[#164225] transition-colors whitespace-nowrap"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      30-Min Dinner Ideas
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerate({ mealType: 'snack', effortLevel: 'quick' })}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#F2F1EC] text-[#1C211D] text-xs font-semibold hover:bg-[#E7E5DC] transition-colors whitespace-nowrap"
                    >
                      Quick 10-Min Snack
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick-Inspiration Secondary Card */}
            <div className="bg-white border border-[#E4E3DC] rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5">
              <div className="relative w-full sm:w-36 h-28 rounded-2xl overflow-hidden bg-[#F2F1EC] shrink-0">
                {!wrapsImgError ? (
                  <Image
                    src={quickFreshImg}
                    alt="Crisp gluten-free turkey lettuce wraps with fresh herbs and lime"
                    fill
                    referrerPolicy="no-referrer"
                    sizes="144px"
                    className="object-cover"
                    onError={() => setWrapsImgError(true)}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#5C655E]">
                    Fresh wraps
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#1C211D]">
                  No walls of recipe text—just clear inspiration
                </h3>
                <p className="text-xs text-[#5C655E] leading-relaxed">
                  You&apos;ll see a crisp description, scaled ingredients, and clean label alerts
                  only when cross-contamination applies. Tap &ldquo;Show Full Recipe&rdquo; when
                  something catches your eye.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
