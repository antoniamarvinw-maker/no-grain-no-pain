'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestore-errors';
import { Household, HouseholdAccount, MemberProfile, SavedMeal } from '@/lib/types';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  householdLoading: boolean;
  householdId: string | null;
  household: Household | null;
  accounts: HouseholdAccount[];
  members: MemberProfile[];
  savedMeals: SavedMeal[];
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  setActiveHouseholdId: (id: string | null) => void;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const [householdLoading, setHouseholdLoading] = useState(true);
  const [household, setHousehold] = useState<Household | null>(null);
  const [accounts, setAccounts] = useState<HouseholdAccount[]>([]);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setHouseholdId(null);
        setHousehold(null);
        setAccounts([]);
        setMembers([]);
        setSavedMeals([]);
        setHouseholdLoading(false);
      } else {
        setHouseholdLoading(true);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  // Watch the user's private mapping document `/users/{uid}` to discover their active householdId
  useEffect(() => {
    if (!authReady || !uid) return;
    const userPath = `users/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        // Wait for server confirmation before switching households so local latency-compensated
        // writes cannot trigger subcollection listeners prematurely.
        if (snap.metadata.hasPendingWrites) return;
        if (snap.exists()) {
          const data = snap.data();
          const activeId =
            typeof data.householdId === 'string' && data.householdId.trim()
              ? data.householdId.trim()
              : null;
          setHouseholdId(activeId);
          if (!activeId) {
            setHousehold(null);
            setAccounts([]);
            setMembers([]);
            setSavedMeals([]);
            setHouseholdLoading(false);
          }
        } else {
          setHouseholdId(null);
          setHousehold(null);
          setAccounts([]);
          setMembers([]);
          setSavedMeals([]);
          setHouseholdLoading(false);
        }
      },
      (error) => {
        setHouseholdLoading(false);
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Verify membership doc first, then attach live household listeners strictly when confirmed
  useEffect(() => {
    if (!authReady || !uid || !householdId) return;

    let cancelled = false;
    let unsubHousehold: (() => void) | undefined;
    let unsubAccounts: (() => void) | undefined;
    let unsubMembers: (() => void) | undefined;
    let unsubMeals: (() => void) | undefined;

    const householdPath = `households/${householdId}`;
    const accountDocPath = `households/${householdId}/accounts/${uid}`;
    const accountsPath = `households/${householdId}/accounts`;
    const membersPath = `households/${householdId}/members`;
    const mealsPath = `households/${householdId}/meals`;

    async function verifyAndSubscribe() {
      try {
        const membershipSnap = await getDoc(doc(db, 'households', householdId!, 'accounts', uid!));
        if (cancelled) return;

        if (!membershipSnap.exists()) {
          // Stale household link or revoked access — return cleanly to household setup/join screen
          setHouseholdId(null);
          setHousehold(null);
          setAccounts([]);
          setMembers([]);
          setSavedMeals([]);
          setHouseholdLoading(false);
          return;
        }
      } catch (error) {
        if (!cancelled) {
          setHouseholdLoading(false);
          handleFirestoreError(error, OperationType.GET, accountDocPath);
        }
        return;
      }

      if (cancelled) return;

      unsubHousehold = onSnapshot(
        doc(db, 'households', householdId!),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setHousehold({
              id: snap.id,
              name: String(d.name || 'Our Kitchen'),
              ownerId: String(d.ownerId || ''),
              inviteCode: String(d.inviteCode || ''),
              recentMealTitles: Array.isArray(d.recentMealTitles) ? d.recentMealTitles : [],
              createdAt: d.createdAt,
              updatedAt: d.updatedAt,
            });
          } else {
            setHousehold(null);
          }
          setHouseholdLoading(false);
        },
        (error) => {
          setHouseholdLoading(false);
          handleFirestoreError(error, OperationType.GET, householdPath);
        }
      );

      unsubAccounts = onSnapshot(
        query(collection(db, 'households', householdId!, 'accounts'), limit(25)),
        (snap) => {
          const list: HouseholdAccount[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              uid: String(d.uid || docSnap.id),
              displayName: String(d.displayName || 'Member'),
              role: d.role === 'owner' ? 'owner' : 'member',
              inviteCode: String(d.inviteCode || ''),
              createdAt: d.createdAt,
            };
          });
          setAccounts(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, accountsPath)
      );

      unsubMembers = onSnapshot(
        query(collection(db, 'households', householdId!, 'members'), limit(25)),
        (snap) => {
          const list: MemberProfile[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              name: String(d.name || 'Member'),
              roleLabel: String(d.roleLabel || ''),
              avatarColor: d.avatarColor || 'forest',
              goals: Array.isArray(d.goals) ? d.goals : [],
              dietaryNotes: String(d.dietaryNotes || ''),
              likedIngredients: Array.isArray(d.likedIngredients) ? d.likedIngredients : [],
              dislikedIngredients: Array.isArray(d.dislikedIngredients)
                ? d.dislikedIngredients
                : [],
              lovedItems: Array.isArray(d.lovedItems) ? d.lovedItems : [],
              okayItems: Array.isArray(d.okayItems) ? d.okayItems : [],
              hatedItems: Array.isArray(d.hatedItems) ? d.hatedItems : [],
              skippedItems: Array.isArray(d.skippedItems) ? d.skippedItems : [],
              createdBy: String(d.createdBy || ''),
              createdAt: d.createdAt,
              updatedAt: d.updatedAt,
            };
          });
          list.sort((a, b) => a.name.localeCompare(b.name));
          setMembers(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, membersPath)
      );

      unsubMeals = onSnapshot(
        query(collection(db, 'households', householdId!, 'meals'), limit(100)),
        (snap) => {
          const list: SavedMeal[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              title: String(d.title || ''),
              description: String(d.description || ''),
              mealType: d.mealType || 'full_meal',
              effortLevel: d.effortLevel || 'weeknight',
              prepTimeMinutes: Number(d.prepTimeMinutes) || 20,
              servings: Number(d.servings) || 2,
              dinerIds: Array.isArray(d.dinerIds) ? d.dinerIds : [],
              dinerNames: Array.isArray(d.dinerNames) ? d.dinerNames : [],
              roughIngredients: Array.isArray(d.roughIngredients) ? d.roughIngredients : [],
              celiacAlerts: Array.isArray(d.celiacAlerts) ? d.celiacAlerts : [],
              compromiseTips: Array.isArray(d.compromiseTips) ? d.compromiseTips : [],
              nutritionalHighlights: Array.isArray(d.nutritionalHighlights)
                ? d.nutritionalHighlights
                : [],
              rating: d.rating || 'none',
              isFavorite: Boolean(d.isFavorite),
              cookedCount: Number(d.cookedCount) || 0,
              lastCookedAt: String(d.lastCookedAt || ''),
              hasFullRecipe: Boolean(d.hasFullRecipe),
              fullRecipeIngredients: Array.isArray(d.fullRecipeIngredients)
                ? d.fullRecipeIngredients
                : [],
              fullRecipeSteps: Array.isArray(d.fullRecipeSteps) ? d.fullRecipeSteps : [],
              fullRecipePrepNotes: String(d.fullRecipePrepNotes || ''),
              createdBy: String(d.createdBy || ''),
              createdAt: d.createdAt,
              updatedAt: d.updatedAt,
            };
          });
          list.sort((a, b) => {
            const ta = (a.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
            const tb = (b.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
            return tb - ta;
          });
          setSavedMeals(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, mealsPath)
      );
    }

    verifyAndSubscribe();

    return () => {
      cancelled = true;
      unsubHousehold?.();
      unsubAccounts?.();
      unsubMembers?.();
      unsubMeals?.();
    };
  }, [authReady, uid, householdId]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in was cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const logOut = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const setActiveHouseholdId = useCallback((id: string | null) => {
    setHouseholdId(id);
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        householdLoading,
        householdId,
        household,
        accounts,
        members,
        savedMeals,
        authError,
        signInWithGoogle,
        logOut,
        setActiveHouseholdId,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
