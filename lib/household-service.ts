'use client';

import { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestore-errors';
import {
  AvatarColor,
  FullRecipeResponse,
  GeneratedMealIdea,
  MealRating,
  MemberProfile,
  SwipeChoice,
} from './types';

function generateSafeId(prefix: string): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 12; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}_${suffix}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars[Math.floor(Math.random() * chars.length)];
    part2 += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GF-${part1}-${part2}`;
}

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeStringList(items: string[], maxItems: number, maxItemLen: number): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim().slice(0, maxItemLen);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (cleaned.length >= maxItems) break;
  }
  return cleaned;
}

export interface StarterMemberInput {
  name: string;
  roleLabel: string;
  avatarColor: AvatarColor;
  goals: string[];
}

export async function createHousehold(
  user: User,
  householdName: string,
  starterMembers: StarterMemberInput[]
): Promise<{ householdId: string; inviteCode: string }> {
  const householdId = generateSafeId('hh');
  const inviteCode = generateInviteCode();
  const cleanName = sanitizeString(householdName || 'Our Gluten-Free Kitchen', 80);
  const displayName = sanitizeString(user.displayName || 'Household Member', 80);

  const userPath = `users/${user.uid}`;
  const householdPath = `households/${householdId}`;

  // Step 1: Atomically create the household, owner account (Master Gate), and invite lookup first.
  // Do NOT touch users/{uid} yet so FirebaseProvider's users/{uid} listener cannot fire before
  // the household and account documents are committed on the server.
  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'households', householdId), {
      name: cleanName,
      ownerId: user.uid,
      inviteCode,
      recentMealTitles: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'households', householdId, 'accounts', user.uid), {
      uid: user.uid,
      displayName,
      role: 'owner',
      inviteCode,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'invites', inviteCode), {
      inviteCode,
      householdId,
      householdName: cleanName,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, householdPath);
  }

  // Step 2: Create initial dining member profiles now that the Master Gate account exists on the server.
  const membersToCreate =
    starterMembers.length > 0
      ? starterMembers
      : [
          {
            name: sanitizeString(user.displayName?.split(' ')[0] || 'Me', 50),
            roleLabel: 'Self',
            avatarColor: 'forest' as AvatarColor,
            goals: [],
          },
        ];

  for (const starter of membersToCreate.slice(0, 8)) {
    const cleanMemberName = sanitizeString(starter.name, 50);
    if (!cleanMemberName) continue;
    await createMemberProfile(householdId, user.uid, {
      name: cleanMemberName,
      roleLabel: sanitizeString(starter.roleLabel || '', 30),
      avatarColor: starter.avatarColor,
      goals: starter.goals,
      dietaryNotes: '',
      likedIngredients: [],
      dislikedIngredients: [],
    });
  }

  // Step 3: Link users/{uid} to the newly committed household so all devices sync cleanly.
  try {
    const existingUserSnap = await getDoc(doc(db, 'users', user.uid));
    if (existingUserSnap.exists()) {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName,
        householdId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName,
        householdId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  return { householdId, inviteCode };
}

export async function joinHouseholdByCode(
  user: User,
  rawCode: string
): Promise<{ householdId: string; householdName: string }> {
  const normalizedCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (normalizedCode.length < 6 || normalizedCode.length > 20) {
    throw new Error('Please enter a valid household invite code (for example, GF-ABCD-1234).');
  }

  const invitePath = `invites/${normalizedCode}`;
  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'invites', normalizedCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, invitePath);
  }

  if (!inviteSnap.exists()) {
    throw new Error('We could not find a household with that invite code. Please double-check it.');
  }

  const inviteData = inviteSnap.data();
  const householdId = String(inviteData.householdId);
  const householdName = String(inviteData.householdName || 'Shared Household');
  const displayName = sanitizeString(user.displayName || 'Household Member', 80);

  const accountPath = `households/${householdId}/accounts/${user.uid}`;
  try {
    const existingAccount = await getDoc(doc(db, 'households', householdId, 'accounts', user.uid));
    if (!existingAccount.exists()) {
      await setDoc(doc(db, 'households', householdId, 'accounts', user.uid), {
        uid: user.uid,
        displayName,
        role: 'member',
        inviteCode: normalizedCode,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, accountPath);
  }

  const userPath = `users/${user.uid}`;
  try {
    const existingUser = await getDoc(doc(db, 'users', user.uid));
    if (existingUser.exists()) {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName,
        householdId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName,
        householdId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  return { householdId, householdName };
}

export async function leaveHousehold(user: User, householdId: string, isOwner: boolean): Promise<void> {
  if (!isOwner) {
    const accountPath = `households/${householdId}/accounts/${user.uid}`;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'accounts', user.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, accountPath);
    }
  }

  const userPath = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      householdId: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function renameHousehold(householdId: string, newName: string): Promise<void> {
  const cleanName = sanitizeString(newName, 80);
  if (!cleanName) return;
  const path = `households/${householdId}`;
  try {
    await updateDoc(doc(db, 'households', householdId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordRecentMealTitles(
  householdId: string,
  existingTitles: string[],
  newTitles: string[]
): Promise<void> {
  const merged = sanitizeStringList([...newTitles, ...existingTitles], 30, 140);
  const path = `households/${householdId}`;
  try {
    await updateDoc(doc(db, 'households', householdId), {
      recentMealTitles: merged,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface MemberProfileInput {
  name: string;
  roleLabel: string;
  avatarColor: AvatarColor;
  goals: string[];
  dietaryNotes: string;
  likedIngredients: string[];
  dislikedIngredients: string[];
}

export async function createMemberProfile(
  householdId: string,
  createdBy: string,
  input: MemberProfileInput
): Promise<string> {
  const memberId = generateSafeId('mem');
  const path = `households/${householdId}/members/${memberId}`;
  try {
    await setDoc(doc(db, 'households', householdId, 'members', memberId), {
      name: sanitizeString(input.name, 50),
      roleLabel: sanitizeString(input.roleLabel, 30),
      avatarColor: input.avatarColor,
      goals: sanitizeStringList(input.goals, 12, 80),
      dietaryNotes: sanitizeString(input.dietaryNotes, 300),
      likedIngredients: sanitizeStringList(input.likedIngredients, 40, 80),
      dislikedIngredients: sanitizeStringList(input.dislikedIngredients, 40, 80),
      lovedItems: [],
      okayItems: [],
      hatedItems: [],
      skippedItems: [],
      createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return memberId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemberProfile(
  householdId: string,
  memberId: string,
  input: MemberProfileInput
): Promise<void> {
  const path = `households/${householdId}/members/${memberId}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'members', memberId), {
      name: sanitizeString(input.name, 50),
      roleLabel: sanitizeString(input.roleLabel, 30),
      avatarColor: input.avatarColor,
      goals: sanitizeStringList(input.goals, 12, 80),
      dietaryNotes: sanitizeString(input.dietaryNotes, 300),
      likedIngredients: sanitizeStringList(input.likedIngredients, 40, 80),
      dislikedIngredients: sanitizeStringList(input.dislikedIngredients, 40, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMemberSwipeAnswer(
  householdId: string,
  member: MemberProfile,
  cardId: string,
  choice: SwipeChoice
): Promise<void> {
  const removeCard = (list: string[]) => list.filter((id) => id !== cardId);
  const lovedItems = choice === 'love' ? [...removeCard(member.lovedItems), cardId] : removeCard(member.lovedItems);
  const okayItems = choice === 'okay' ? [...removeCard(member.okayItems), cardId] : removeCard(member.okayItems);
  const hatedItems = choice === 'hate' ? [...removeCard(member.hatedItems), cardId] : removeCard(member.hatedItems);
  const skippedItems = choice === 'skip' ? [...removeCard(member.skippedItems), cardId] : removeCard(member.skippedItems);

  const path = `households/${householdId}/members/${member.id}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'members', member.id), {
      lovedItems: sanitizeStringList(lovedItems, 60, 80),
      okayItems: sanitizeStringList(okayItems, 60, 80),
      hatedItems: sanitizeStringList(hatedItems, 60, 80),
      skippedItems: sanitizeStringList(skippedItems, 60, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearMemberSkippedCards(
  householdId: string,
  member: MemberProfile
): Promise<void> {
  const path = `households/${householdId}/members/${member.id}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'members', member.id), {
      lovedItems: sanitizeStringList(member.lovedItems, 60, 80),
      okayItems: sanitizeStringList(member.okayItems, 60, 80),
      hatedItems: sanitizeStringList(member.hatedItems, 60, 80),
      skippedItems: [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function undoMemberSwipeCard(
  householdId: string,
  member: MemberProfile,
  cardId: string
): Promise<void> {
  const path = `households/${householdId}/members/${member.id}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'members', member.id), {
      lovedItems: sanitizeStringList(member.lovedItems.filter((id) => id !== cardId), 60, 80),
      okayItems: sanitizeStringList(member.okayItems.filter((id) => id !== cardId), 60, 80),
      hatedItems: sanitizeStringList(member.hatedItems.filter((id) => id !== cardId), 60, 80),
      skippedItems: sanitizeStringList(member.skippedItems.filter((id) => id !== cardId), 60, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemberProfile(householdId: string, memberId: string): Promise<void> {
  const path = `households/${householdId}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildMealDocumentPayload(meal: GeneratedMealIdea, createdBy: string) {
  return {
    title: sanitizeString(meal.title, 140),
    description: sanitizeString(meal.description, 500),
    mealType: meal.mealType,
    effortLevel: meal.effortLevel,
    prepTimeMinutes: Math.max(1, Math.min(300, Math.round(meal.prepTimeMinutes || 20))),
    servings: Math.max(1, Math.min(20, Math.round(meal.servings || 2))),
    dinerIds: sanitizeStringList(meal.dinerIds, 20, 128),
    dinerNames: sanitizeStringList(meal.dinerNames, 20, 60),
    roughIngredients: sanitizeStringList(meal.roughIngredients, 30, 180),
    celiacAlerts: sanitizeStringList(meal.celiacAlerts, 10, 260),
    compromiseTips: sanitizeStringList(meal.compromiseTips, 10, 260),
    nutritionalHighlights: sanitizeStringList(meal.nutritionalHighlights, 10, 120),
    rating: meal.rating,
    isFavorite: meal.isFavorite,
    cookedCount: Math.max(0, Math.min(1000, Math.round(meal.cookedCount || 0))),
    lastCookedAt: sanitizeString(meal.lastCookedAt || '', 40),
    hasFullRecipe: meal.hasFullRecipe,
    fullRecipeIngredients: sanitizeStringList(meal.fullRecipeIngredients, 60, 200),
    fullRecipeSteps: sanitizeStringList(meal.fullRecipeSteps, 40, 600),
    fullRecipePrepNotes: sanitizeString(meal.fullRecipePrepNotes || '', 600),
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function saveMealRating(
  householdId: string,
  createdBy: string,
  meal: GeneratedMealIdea,
  rating: MealRating
): Promise<string> {
  const isFavorite = rating === 'up';
  const docId = meal.savedMealId || generateSafeId('meal');
  const path = `households/${householdId}/meals/${docId}`;

  try {
    if (meal.savedMealId) {
      await updateDoc(doc(db, 'households', householdId, 'meals', docId), {
        rating,
        isFavorite,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, 'households', householdId, 'meals', docId),
        buildMealDocumentPayload({ ...meal, rating, isFavorite }, createdBy)
      );
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, meal.savedMealId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function markMealCooked(
  householdId: string,
  createdBy: string,
  meal: GeneratedMealIdea
): Promise<string> {
  const docId = meal.savedMealId || generateSafeId('meal');
  const path = `households/${householdId}/meals/${docId}`;
  const nextCount = Math.min(1000, (meal.cookedCount || 0) + 1);
  const cookedIso = new Date().toISOString();

  try {
    if (meal.savedMealId) {
      await updateDoc(doc(db, 'households', householdId, 'meals', docId), {
        cookedCount: nextCount,
        lastCookedAt: cookedIso,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, 'households', householdId, 'meals', docId),
        buildMealDocumentPayload(
          { ...meal, cookedCount: nextCount, lastCookedAt: cookedIso },
          createdBy
        )
      );
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, meal.savedMealId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveMealFullRecipe(
  householdId: string,
  createdBy: string,
  meal: GeneratedMealIdea,
  recipe: FullRecipeResponse
): Promise<string> {
  const docId = meal.savedMealId || generateSafeId('meal');
  const path = `households/${householdId}/meals/${docId}`;
  const cleanIngredients = sanitizeStringList(recipe.ingredients, 60, 200);
  const cleanSteps = sanitizeStringList(recipe.steps, 40, 600);
  const cleanNotes = sanitizeString(recipe.prepNotes || '', 600);

  try {
    if (meal.savedMealId) {
      await updateDoc(doc(db, 'households', householdId, 'meals', docId), {
        hasFullRecipe: true,
        fullRecipeIngredients: cleanIngredients,
        fullRecipeSteps: cleanSteps,
        fullRecipePrepNotes: cleanNotes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, 'households', householdId, 'meals', docId),
        buildMealDocumentPayload(
          {
            ...meal,
            hasFullRecipe: true,
            fullRecipeIngredients: cleanIngredients,
            fullRecipeSteps: cleanSteps,
            fullRecipePrepNotes: cleanNotes,
          },
          createdBy
        )
      );
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, meal.savedMealId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeSavedMeal(householdId: string, mealId: string): Promise<void> {
  const path = `households/${householdId}/meals/${mealId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'meals', mealId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
