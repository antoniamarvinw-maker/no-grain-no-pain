import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel, Type } from '@google/genai';
import {
  formatGeminiErrorResponse,
  generateContentWithRetry,
  parseGeminiJson,
} from '@/lib/gemini';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface RecipeRequestBody {
  title: string;
  description: string;
  servings: number;
  prepTimeMinutes: number;
  dinerNames: string[];
  roughIngredients: string[];
  compromiseTips: string[];
  celiacAlerts: string[];
  nutritionalHighlights: string[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RecipeRequestBody;
    const {
      title,
      description,
      servings = 2,
      prepTimeMinutes = 25,
      dinerNames = [],
      roughIngredients = [],
      compromiseTips = [],
      celiacAlerts = [],
      nutritionalHighlights = [],
    } = body;

    if (!title) {
      return NextResponse.json({ error: 'Meal title is required to expand a recipe.' }, { status: 400 });
    }

    const systemInstruction = `You are a precision celiac-safe home chef expanding a light meal idea into a clear, practical, easy-to-follow kitchen recipe.
STRICT RULES:
1. 100% CELIAC-SAFE: Every single measurement and ingredient MUST be strictly gluten-free. Explicitly label "certified gluten-free" on any at-risk items (tamari, oats, broth, curry paste, corn tortillas, spices, etc.).
2. EXACT SCALING: Scale every ingredient measurement accurately for exactly ${servings} ${servings === 1 ? 'serving' : 'servings'}.
3. COMPROMISE INTEGRATION: If compromise/separation tips are provided, weave the exact separation or swap right into the numbered cooking steps (using the diners' names) so the home cook never forgets.
4. KITCHEN-FRIENDLY CLARITY: Write 5-9 crisp, scannable steps designed to be read on a phone while cooking. Keep each step under 280 characters.`;

    const prompt = `Expand this gluten-free meal idea into a complete recipe:

Title: ${title}
Overview: ${description}
Servings: ${servings} (${dinerNames.length ? dinerNames.join(', ') : `${servings} people`})
Target time: ~${prepTimeMinutes} minutes
Rough ingredients: ${roughIngredients.join(', ')}
Nutritional targets: ${nutritionalHighlights.join(', ') || 'Balanced gluten-free'}
Compromise / swap instructions to weave in: ${compromiseTips.length ? compromiseTips.join(' | ') : 'None'}
Celiac safety reminders: ${celiacAlerts.length ? celiacAlerts.join(' | ') : 'Naturally gluten-free ingredients; maintain clean surfaces'}`;

    const response = await generateContentWithRetry({
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ingredients: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Exact measured ingredients scaled to the requested servings.',
            },
            steps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Clear sequential cooking instructions without leading step numbers.',
            },
            prepNotes: {
              type: Type.STRING,
              description: 'One concise helpful make-ahead, cross-contamination, or storage tip.',
            },
          },
          required: ['ingredients', 'steps', 'prepNotes'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'Unable to expand the recipe right now. Please try again.' },
        { status: 502 }
      );
    }

    const parsed = parseGeminiJson<{
      ingredients: string[];
      steps: string[];
      prepNotes: string;
    }>(rawText);

    return NextResponse.json({
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients.slice(0, 40) : [],
      steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 20) : [],
      prepNotes: String(parsed.prepNotes || '').slice(0, 500),
    });
  } catch (error) {
    console.error('Recipe expansion error:', error);
    const { status, message } = formatGeminiErrorResponse(error);
    return NextResponse.json({ error: message }, { status });
  }
}
