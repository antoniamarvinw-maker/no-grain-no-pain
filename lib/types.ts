export type AvatarColor = 'forest' | 'sage' | 'amber' | 'clay' | 'slate' | 'plum';
export type MealType = 'breakfast' | 'snack' | 'full_meal';
export type EffortLevel = 'quick' | 'weeknight' | 'weekend';
export type MealRating = 'up' | 'down' | 'none';
export type SwipeChoice = 'love' | 'okay' | 'hate' | 'skip';
export type ActiveTab = 'generator' | 'quiz' | 'favorites' | 'household';

export const AVATAR_COLORS: {
  id: AvatarColor;
  label: string;
  bg: string;
  text: string;
  ring: string;
}[] = [
  { id: 'forest', label: 'Basil', bg: 'bg-[#1E5631]', text: 'text-white', ring: 'ring-[#1E5631]/30' },
  { id: 'sage', label: 'Sage', bg: 'bg-[#4E6E58]', text: 'text-white', ring: 'ring-[#4E6E58]/30' },
  { id: 'amber', label: 'Saffron', bg: 'bg-[#B45309]', text: 'text-white', ring: 'ring-[#B45309]/30' },
  { id: 'clay', label: 'Paprika', bg: 'bg-[#9A4435]', text: 'text-white', ring: 'ring-[#9A4435]/30' },
  { id: 'slate', label: 'Olive Ink', bg: 'bg-[#3B4A43]', text: 'text-white', ring: 'ring-[#3B4A43]/30' },
  { id: 'plum', label: 'Fig', bg: 'bg-[#6B3E54]', text: 'text-white', ring: 'ring-[#6B3E54]/30' },
];

export const PRESET_GOALS: string[] = [
  'High Protein',
  'Less Sugar',
  'Less Fat',
  'High Fiber',
  'Dairy-Free',
  'Vegetarian',
  'Low Carb',
  'Kid-Friendly',
  'Nut-Free',
  'Low Sodium',
];

export interface UserAccount {
  uid: string;
  displayName: string;
  householdId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Household {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  recentMealTitles: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HouseholdAccount {
  uid: string;
  displayName: string;
  role: 'owner' | 'member';
  inviteCode: string;
  createdAt?: unknown;
}

export interface MemberProfile {
  id: string;
  name: string;
  roleLabel: string;
  avatarColor: AvatarColor;
  goals: string[];
  dietaryNotes: string;
  likedIngredients: string[];
  dislikedIngredients: string[];
  lovedItems: string[];
  okayItems: string[];
  hatedItems: string[];
  skippedItems: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GeneratedMealIdea {
  id: string;
  title: string;
  description: string;
  mealType: MealType;
  effortLevel: EffortLevel;
  prepTimeMinutes: number;
  servings: number;
  dinerIds: string[];
  dinerNames: string[];
  roughIngredients: string[];
  celiacAlerts: string[];
  compromiseTips: string[];
  nutritionalHighlights: string[];
  isResurfacedFavorite?: boolean;
  resurfacedNote?: string;
  savedMealId?: string;
  rating: MealRating;
  isFavorite: boolean;
  cookedCount: number;
  lastCookedAt: string;
  hasFullRecipe: boolean;
  fullRecipeIngredients: string[];
  fullRecipeSteps: string[];
  fullRecipePrepNotes: string;
}

export interface SavedMeal extends Omit<GeneratedMealIdea, 'isResurfacedFavorite' | 'resurfacedNote' | 'savedMealId'> {
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FullRecipeResponse {
  ingredients: string[];
  steps: string[];
  prepNotes: string;
}

export function getAvatarColorMeta(color: AvatarColor) {
  return AVATAR_COLORS.find((c) => c.id === color) ?? AVATAR_COLORS[0];
}
