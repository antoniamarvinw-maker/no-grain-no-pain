import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel, Type } from '@google/genai';
import {
  formatGeminiErrorResponse,
  generateContentWithRetry,
  parseGeminiJson,
} from '@/lib/gemini';
import { TASTE_CARD_MAP } from '@/lib/taste-cards';
import { EffortLevel, MealType } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface MemberPayload {
  id: string;
  name: string;
  roleLabel?: string;
  goals: string[];
  dietaryNotes?: string;
  likedIngredients: string[];
  dislikedIngredients: string[];
  lovedItems: string[];
  okayItems: string[];
  hatedItems: string[];
}

interface FavoriteCandidate {
  id: string;
  title: string;
  mealType: MealType;
  lastCookedAt?: string;
  cookedCount?: number;
}

interface GenerateRequestBody {
  members: MemberPayload[];
  mealType: MealType;
  effortLevel: EffortLevel;
  cravingNote?: string;
  recentMealTitles?: string[];
  dislikedMealTitles?: string[];
  favoriteMeals?: FavoriteCandidate[];
}

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast (morning meal)',
  snack: 'Snack or light bite',
  full_meal: 'Full Meal (lunch or dinner)',
};

const EFFORT_LABELS: Record<EffortLevel, string> = {
  quick: 'Quick / No-Cook (under 10-15 minutes, minimal dishes)',
  weeknight: 'Everyday Weeknight (~25-35 minutes, straightforward cooking)',
  weekend: 'Weekend / More Effort (40-75 minutes, rewarding home-cooked project)',
};

function mapCardIds(ids: string[]): string[] {
  return ids
    .map((id) => TASTE_CARD_MAP[id]?.promptLabel ?? id)
    .filter(Boolean);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateRequestBody;
    const {
      members = [],
      mealType = 'full_meal',
      effortLevel = 'weeknight',
      cravingNote = '',
      recentMealTitles = [],
      dislikedMealTitles = [],
      favoriteMeals = [],
    } = body;

    if (!Array.isArray(members) || members.length === 0) {
      return NextResponse.json(
        { error: 'Select at least one household member to generate meal ideas.' },
        { status: 400 }
      );
    }

    const servings = members.length;
    const allGoals = Array.from(new Set(members.flatMap((m) => m.goals || [])));

    const memberSummaries = members
      .map((m) => {
        const loves = [...mapCardIds(m.lovedItems || []), ...(m.likedIngredients || [])];
        const okays = mapCardIds(m.okayItems || []);
        const hates = [...mapCardIds(m.hatedItems || []), ...(m.dislikedIngredients || [])];
        return [
          `- ${m.name}${m.roleLabel ? ` (${m.roleLabel})` : ''}:`,
          `  Nutritional & dietary goals: ${m.goals?.length ? m.goals.join(', ') : 'None specified'}`,
          `  Custom notes: ${m.dietaryNotes?.trim() || 'None'}`,
          `  Loves: ${loves.length ? loves.join(', ') : 'Open to ideas'}`,
          `  Okay with: ${okays.length ? okays.join(', ') : 'None recorded'}`,
          `  Hates / Avoids: ${hates.length ? hates.join(', ') : 'None'}`,
        ].join('\n');
      })
      .join('\n\n');

    // Find eligible older favorites matching mealType (not in the very most recent 4 generated titles)
    const recentLower = new Set(recentMealTitles.slice(0, 6).map((t) => t.toLowerCase()));
    const matchingFavorites = favoriteMeals.filter(
      (f) => f.mealType === mealType && !recentLower.has(f.title.toLowerCase())
    );

    const systemInstruction = `You are a warm, practical celiac-safe household meal planner.
CRITICAL RULES YOU MUST ALWAYS FOLLOW:
1. 100% STRICTLY CELIAC-SAFE & GLUTEN-FREE: Never suggest wheat, barley, rye, triticale, spelt, kamut, farro, bulgur, couscous, regular soy sauce, malt vinegar, regular breadcrumbs, regular flour tortillas, or beer. Every ingredient must be naturally gluten-free or explicitly certified gluten-free.
2. GROUP NUTRITIONAL ALIGNMENT: Satisfy EVERY active nutritional goal of ALL selected diners simultaneously (e.g., if one wants High Protein and another wants Less Sugar, every meal MUST be both high-protein and low-sugar).
3. COMPROMISE & SMART SWAPS: Prioritize shared loves. When selected diners have conflicting tastes (e.g., one loves mushrooms, spicy chili, cilantro, olives, or feta and another hates it), do NOT throw away great dishes—propose a cohesive shared base meal and write a concrete, 1-line practical separation/swap tip using the actual members' names (e.g., "Set aside Sam's bowl before stirring in the mushrooms" or "Serve jalapeños and coriander on the side for Maya"). If everyone aligns with no conflict, leave compromiseTips as an empty array [].
4. LIGHT INSPIRATION FIRST: Keep descriptions warm, appetizing, and concise (1-2 short sentences, max 220 chars). Give rough ingredient combinations scaled naturally for exactly ${servings} ${servings === 1 ? 'person' : 'people'} (6-10 concise items like "400g chicken thighs" or "2 avocados"). Do NOT write cooking steps yet.
5. CLEAN INLINE CELIAC ALERTS: Include an item in celiacAlerts ONLY when a suggested meal uses an ingredient with a known hidden-gluten or cross-contamination risk (e.g., soy sauce/tamari, oats, broth/stock, curry paste, corn tortillas, sausages, spice mixes, sauces, miso, gluten-free pasta). Format each alert cleanly as a short one-liner starting with "Check label:" or "Use certified GF" (e.g., "Check label: Ensure tamari and broth are certified gluten-free"). If every ingredient is whole/unprocessed with zero hidden-gluten risk, return an empty array [] for celiacAlerts.
6. AVOID REPEATS & SMART ROTATION: Do not repeat meals listed under recently generated or disliked meals. Provide 3 genuinely distinct meal styles.`;

    const userPrompt = `Generate exactly 3 strictly gluten-free meal ideas for this household moment.

DINERS (${servings} ${servings === 1 ? 'person' : 'people'}):
${memberSummaries}

COMBINED ACTIVE GOALS TO SATISFY SIMULTANEOUSLY:
${allGoals.length ? allGoals.join(', ') : 'Balanced, wholesome gluten-free eating'}

MEAL CONTEXT:
- Meal type: ${MEAL_TYPE_LABELS[mealType]}
- Time & effort: ${EFFORT_LABELS[effortLevel]}
- Servings to scale rough ingredients for: ${servings}
${cravingNote.trim() ? `- Special kitchen note from user: "${cravingNote.trim().slice(0, 180)}"` : ''}

RECENTLY SUGGESTED MEALS (avoid repeating these):
${recentMealTitles.length ? recentMealTitles.slice(0, 20).join(' | ') : 'None yet'}

PREVIOUSLY DISLIKED MEALS (avoid these and similar dishes):
${dislikedMealTitles.length ? dislikedMealTitles.slice(0, 15).join(' | ') : 'None'}

PAST HOUSEHOLD FAVORITES FOR THIS MEAL TYPE (optional smart resurface):
${
  matchingFavorites.length
    ? matchingFavorites
        .slice(0, 5)
        .map(
          (f) =>
            `- "${f.title}" (id: ${f.id}${f.lastCookedAt ? `, last cooked ${f.lastCookedAt.slice(0, 10)}` : ''})`
        )
        .join('\n') +
      '\nIf one of these past favorites fits today’s diners, goals, and effort well, you may gently resurface ONE of them as 1 of the 3 ideas (setting isResurfacedFavorite: true, resurfacedNote like "Revisit a favorite: Your household loved this before", and matchingFavoriteId to its id). Otherwise generate 3 fresh ideas.'
    : 'None available yet — generate 3 fresh ideas.'
}`;

    const response = await generateContentWithRetry({
      contents: userPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ideas: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: {
                    type: Type.STRING,
                    description: 'Appetizing, natural meal title under 90 characters.',
                  },
                  description: {
                    type: Type.STRING,
                    description: 'Brief enticing 1-2 sentence overview of flavors and appeal.',
                  },
                  prepTimeMinutes: {
                    type: Type.INTEGER,
                    description: 'Realistic total prep and cook time in minutes.',
                  },
                  roughIngredients: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: `Rough ingredient combination scaled for ${servings} servings (6-10 concise items).`,
                  },
                  celiacAlerts: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      'Empty array if naturally whole-food GF; otherwise 1-2 short one-line cross-contamination/label warnings.',
                  },
                  compromiseTips: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      'Practical 1-line swap or separation tip naming diners when tastes conflict; empty array if no conflict.',
                  },
                  nutritionalHighlights: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '1-3 short labels matching the group goals (e.g., "High Protein", "Low Sugar").',
                  },
                  isResurfacedFavorite: {
                    type: Type.BOOLEAN,
                    description: 'True only if resurfacing a listed past household favorite.',
                  },
                  resurfacedNote: {
                    type: Type.STRING,
                    description: 'Short warm reminder if resurfacing a favorite, otherwise empty string.',
                  },
                  matchingFavoriteId: {
                    type: Type.STRING,
                    description: 'Exact id of the resurfaced favorite from the prompt, or empty string.',
                  },
                },
                required: [
                  'title',
                  'description',
                  'prepTimeMinutes',
                  'roughIngredients',
                  'celiacAlerts',
                  'compromiseTips',
                  'nutritionalHighlights',
                  'isResurfacedFavorite',
                  'resurfacedNote',
                  'matchingFavoriteId',
                ],
              },
            },
          },
          required: ['ideas'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'The meal planner returned an empty response. Please try again.' },
        { status: 502 }
      );
    }

    const parsed = parseGeminiJson<{
      ideas: Array<{
        title: string;
        description: string;
        prepTimeMinutes: number;
        roughIngredients: string[];
        celiacAlerts: string[];
        compromiseTips: string[];
        nutritionalHighlights: string[];
        isResurfacedFavorite: boolean;
        resurfacedNote: string;
        matchingFavoriteId: string;
      }>;
    }>(rawText);

    const dinerIds = members.map((m) => m.id);
    const dinerNames = members.map((m) => m.name);

    const formattedIdeas = (parsed.ideas || []).slice(0, 3).map((idea, idx) => ({
      id: `idea_${Date.now()}_${idx}`,
      title: String(idea.title || 'Gluten-Free Dish').slice(0, 140),
      description: String(idea.description || '').slice(0, 500),
      mealType,
      effortLevel,
      prepTimeMinutes: Math.max(5, Math.min(180, Number(idea.prepTimeMinutes) || 20)),
      servings,
      dinerIds,
      dinerNames,
      roughIngredients: Array.isArray(idea.roughIngredients) ? idea.roughIngredients.slice(0, 15) : [],
      celiacAlerts: Array.isArray(idea.celiacAlerts)
        ? idea.celiacAlerts.filter((a) => typeof a === 'string' && a.trim().length > 0).slice(0, 4)
        : [],
      compromiseTips: Array.isArray(idea.compromiseTips)
        ? idea.compromiseTips.filter((t) => typeof t === 'string' && t.trim().length > 0).slice(0, 4)
        : [],
      nutritionalHighlights: Array.isArray(idea.nutritionalHighlights)
        ? idea.nutritionalHighlights.filter((n) => typeof n === 'string' && n.trim().length > 0).slice(0, 4)
        : [],
      isResurfacedFavorite: Boolean(idea.isResurfacedFavorite && idea.matchingFavoriteId),
      resurfacedNote: idea.isResurfacedFavorite ? String(idea.resurfacedNote || 'Revisit a household favorite') : '',
      savedMealId: idea.isResurfacedFavorite && idea.matchingFavoriteId ? idea.matchingFavoriteId : undefined,
      rating: (idea.isResurfacedFavorite && idea.matchingFavoriteId ? 'up' : 'none') as 'up' | 'down' | 'none',
      isFavorite: Boolean(idea.isResurfacedFavorite && idea.matchingFavoriteId),
      cookedCount: 0,
      lastCookedAt: '',
      hasFullRecipe: false,
      fullRecipeIngredients: [],
      fullRecipeSteps: [],
      fullRecipePrepNotes: '',
    }));

    return NextResponse.json({ ideas: formattedIdeas });
  } catch (error) {
    console.error('Meal generation error:', error);
    const { status, message } = formatGeminiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}
