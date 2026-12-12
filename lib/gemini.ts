import { GoogleGenAI, GenerateContentResponse, GenerateContentParameters } from '@google/genai';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const MEAL_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_MEAL_MODEL = 'gemini-3.5-flash-lite';

function isTransientError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily') ||
    lower.includes('500') ||
    lower.includes('504') ||
    lower.includes('deadline') ||
    lower.includes('timeout')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls the primary Gemini model and fails over rapidly to the fast lite model
 * if the primary model is experiencing a 503 high-demand spike, avoiding gateway timeouts.
 */
export async function generateContentWithRetry(
  params: Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> {
  const ai = getGeminiClient();

  try {
    return await ai.models.generateContent({
      ...params,
      model: MEAL_MODEL,
    });
  } catch (primaryError) {
    if (!isTransientError(primaryError)) {
      throw primaryError;
    }

    // Brief backoff before failing over to the fast secondary model
    await sleep(500);

    const fallbackConfig = params.config ? { ...params.config } : undefined;
    if (fallbackConfig && 'thinkingConfig' in fallbackConfig) {
      delete fallbackConfig.thinkingConfig;
    }

    try {
      return await ai.models.generateContent({
        ...params,
        model: FALLBACK_MEAL_MODEL,
        config: fallbackConfig,
      });
    } catch (fallbackError) {
      if (!isTransientError(fallbackError)) {
        throw fallbackError;
      }

      // One final quick retry on the fallback model
      await sleep(900);
      return await ai.models.generateContent({
        ...params,
        model: FALLBACK_MEAL_MODEL,
        config: fallbackConfig,
      });
    }
  }
}

export function parseGeminiJson<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(stripped) as T;
}

export function formatGeminiErrorResponse(error: unknown): {
  status: number;
  message: string;
} {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return {
      status: 503,
      message:
        'The meal planner AI is temporarily experiencing high demand. Please wait a few seconds and try again.',
    };
  }

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'The AI request limit was temporarily reached. Please wait a moment and try again.',
    };
  }

  if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 503,
      message:
        'Unable to connect to the AI service right now. Please check your Gemini API key in Settings > Secrets.',
    };
  }

  return {
    status: 500,
    message: 'Unable to generate meal ideas right now. Please try again in a moment.',
  };
}
