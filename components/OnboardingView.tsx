'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ArrowRight,
  KeyRound,
  LogOut,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import heroTableImg from '@/src/assets/images/hero_gluten_free_table_1796975863850.jpg';
import { useFirebase } from './FirebaseProvider';
import {
  createHousehold,
  joinHouseholdByCode,
  StarterMemberInput,
} from '@/lib/household-service';
import { AVATAR_COLORS, AvatarColor, PRESET_GOALS } from '@/lib/types';

function readInitialJoinCode(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return (params.get('join') || '').toUpperCase();
}

export function OnboardingView() {
  const { user, signInWithGoogle, logOut, authError, setActiveHouseholdId } = useFirebase();
  const [inviteCode, setInviteCode] = useState<string>(() => readInitialJoinCode());
  const [mode, setMode] = useState<'create' | 'join'>(() =>
    readInitialJoinCode() ? 'join' : 'create'
  );
  const [householdNameDraft, setHouseholdNameDraft] = useState<string | null>(null);
  const [starterMembersDraft, setStarterMembersDraft] = useState<StarterMemberInput[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const firstName = user?.displayName?.split(' ')[0] || '';
  const householdName = householdNameDraft ?? (firstName ? `${firstName}'s Kitchen` : '');
  const starterMembers: StarterMemberInput[] = starterMembersDraft ?? [
    { name: firstName, roleLabel: 'Self', avatarColor: 'forest', goals: ['High Protein'] },
  ];

  const updateStarterMembers = (updater: (prev: StarterMemberInput[]) => StarterMemberInput[]) => {
    setStarterMembersDraft((prev) =>
      updater(
        prev ?? [
          { name: firstName, roleLabel: 'Self', avatarColor: 'forest', goals: ['High Protein'] },
        ]
      )
    );
  };

  const handleAddStarterMember = () => {
    if (starterMembers.length >= 6) return;
    const nextColor = AVATAR_COLORS[starterMembers.length % AVATAR_COLORS.length].id as AvatarColor;
    updateStarterMembers((prev) => [
      ...prev,
      { name: '', roleLabel: 'Partner', avatarColor: nextColor, goals: [] },
    ]);
  };

  const handleRemoveStarterMember = (index: number) => {
    if (starterMembers.length <= 1) return;
    updateStarterMembers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleToggleStarterGoal = (index: number, goal: string) => {
    updateStarterMembers((prev) =>
      prev.map((m, i) => {
        if (i !== index) return m;
        const has = m.goals.includes(goal);
        return {
          ...m,
          goals: has ? m.goals.filter((g) => g !== goal) : [...m.goals, goal].slice(0, 6),
        };
      })
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    const validMembers = starterMembers.filter((m) => m.name.trim().length > 0);
    if (!householdName.trim()) {
      setFormError('Give your household kitchen a name to continue.');
      return;
    }
    if (validMembers.length === 0) {
      setFormError('Add at least one household member name.');
      return;
    }

    setSubmitting(true);
    try {
      const { householdId } = await createHousehold(user, householdName.trim(), validMembers);
      setActiveHouseholdId(householdId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create household right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    if (!inviteCode.trim()) {
      setFormError('Enter the shared invite code from another household device.');
      return;
    }

    setSubmitting(true);
    try {
      const { householdId } = await joinHouseholdByCode(user, inviteCode);
      setActiveHouseholdId(householdId);
      if (typeof window !== 'undefined' && window.location.search.includes('join=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not join household.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C211D] flex flex-col">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="w-full border-b border-[#E4E3DC] bg-[#FAF9F6]/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-tight text-[#1C211D] whitespace-nowrap shrink-0">
            Grainfree Table
          </span>
          <div className="hidden md:flex items-center gap-6 text-sm text-[#5C655E]">
            <span className="whitespace-nowrap shrink-0">100% Celiac-Safe</span>
            <span className="whitespace-nowrap shrink-0">Shared Household Sync</span>
            <span className="whitespace-nowrap shrink-0">Smart Compromise Swaps</span>
          </div>
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={logOut}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-[#5C655E] hover:text-[#1C211D] border border-[#E4E3DC] bg-white rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-[#1E5631] hover:bg-[#164225] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-10 lg:py-16">
        {!user ? (
          /* Signed-out Hero Split */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-center space-y-8"
            >
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#1E5631] tracking-wide">
                  Celiac-safe household meal discovery
                </p>
                <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-semibold tracking-tight text-[#1C211D] leading-[1.12]">
                  Gluten-free meals tailored to who is eating tonight.
                </h1>
                <p className="text-base text-[#5C655E] leading-relaxed max-w-xl">
                  Build quick taste profiles for everyone at your table, align every nutritional
                  goal at once, and get light, strictly celiac-safe inspiration with practical
                  swaps when tastes differ.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-3 min-h-[52px] px-7 py-3.5 rounded-xl bg-[#1E5631] text-white text-sm font-semibold hover:bg-[#164225] active:scale-[0.99] transition-all whitespace-nowrap"
                >
                  Continue with Google
                  <ArrowRight className="w-4 h-4" />
                </button>
                {authError && (
                  <p className="text-sm text-[#B9382C]" role="alert">
                    {authError}
                  </p>
                )}
                <p className="text-xs text-[#5C655E]">
                  Syncs your shared household across phones, tablets, and desktop in real time.
                </p>
              </div>

              <div className="pt-6 border-t border-[#E4E3DC] grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <h2 className="text-sm font-semibold text-[#1C211D]">Strictly Celiac-Safe</h2>
                  <p className="mt-1 text-xs text-[#5C655E] leading-relaxed">
                    Every dish is gluten-free by default with clean inline alerts for hidden risks.
                  </p>
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#1C211D]">Quickfire Taste Swipes</h2>
                  <p className="mt-1 text-xs text-[#5C655E] leading-relaxed">
                    Swipe Love, Okay, Hate, or Skip on cuisines and polarizing ingredients in seconds.
                  </p>
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#1C211D]">Smart Table Swaps</h2>
                  <p className="mt-1 text-xs text-[#5C655E] leading-relaxed">
                    One shared base meal with effortless portion tips so nobody cooks two dinners.
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 relative min-h-[300px] sm:min-h-[420px] lg:min-h-full rounded-3xl overflow-hidden border border-[#E4E3DC] bg-[#F2F1EC]"
            >
              {!imgError ? (
                <Image
                  src={heroTableImg}
                  alt="Sunlit table spread of naturally gluten-free roasted salmon, quinoa salad, and green vegetables"
                  fill
                  priority
                  referrerPolicy="no-referrer"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-center text-sm text-[#5C655E]">
                  Naturally gluten-free home cooking
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 sm:p-8 text-white">
                <p className="text-xs font-medium text-white/85">
                  Light inspiration first · Full recipe only when you want it
                </p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-lg sm:text-xl font-medium">
                  Lemon-Dill Salmon, Saffron Quinoa &amp; Charred Greens
                </p>
              </div>
            </motion.div>
          </div>
        ) : (
          /* Signed-in Household Setup (Create or Join) */
          <div className="max-w-2xl mx-auto space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#1E5631]">
                Welcome, {user.displayName?.split(' ')[0] || 'there'}
              </p>
              <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-semibold text-[#1C211D]">
                Set up your shared household
              </h1>
              <p className="text-sm text-[#5C655E] leading-relaxed">
                Start a new kitchen workspace for your household, or enter an invite code to join a
                partner, family member, or roommate already using Grainfree Table.
              </p>
            </div>

            {/* Segmented Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#F2F1EC] rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setFormError(null);
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'create'
                    ? 'bg-white text-[#1C211D] shadow-xs'
                    : 'text-[#5C655E] hover:text-[#1C211D]'
                }`}
              >
                <Users className="w-4 h-4" />
                Start a Household
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('join');
                  setFormError(null);
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'join'
                    ? 'bg-white text-[#1C211D] shadow-xs'
                    : 'text-[#5C655E] hover:text-[#1C211D]'
                }`}
              >
                <KeyRound className="w-4 h-4" />
                Join with Invite Code
              </button>
            </div>

            {mode === 'create' ? (
              <form
                onSubmit={handleCreateSubmit}
                className="bg-white border border-[#E4E3DC] rounded-3xl p-6 sm:p-8 space-y-7"
              >
                <div className="space-y-2">
                  <label htmlFor="household-name" className="block text-sm font-semibold text-[#1C211D]">
                    Household Name
                  </label>
                  <input
                    id="household-name"
                    type="text"
                    maxLength={80}
                    required
                    value={householdName}
                    onChange={(e) => setHouseholdNameDraft(e.target.value)}
                    placeholder="e.g., The Miller Kitchen"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-sm text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-sm font-semibold text-[#1C211D]">Who eats at your table?</h2>
                      <p className="text-xs text-[#5C655E] mt-0.5">
                        Add everyone in your household now—you can edit details anytime.
                      </p>
                    </div>
                    {starterMembers.length < 6 && (
                      <button
                        type="button"
                        onClick={handleAddStarterMember}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#1E5631] bg-[#EDF3EE] hover:bg-[#DFECE1] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Person
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-[#ECEBE4]">
                    {starterMembers.map((member, index) => (
                      <div key={index} className="py-4 first:pt-1 last:pb-0 space-y-3">
                        <div className="flex items-center gap-3">
                          <input
                            type="text"
                            maxLength={50}
                            required
                            value={member.name}
                            onChange={(e) =>
                              updateStarterMembers((prev) =>
                                prev.map((item, i) =>
                                  i === index ? { ...item, name: e.target.value } : item
                                )
                              )
                            }
                            placeholder={index === 0 ? 'Your name' : 'Name (e.g., Sam, Maya)'}
                            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-sm text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
                          />
                          <input
                            type="text"
                            maxLength={30}
                            value={member.roleLabel}
                            onChange={(e) =>
                              updateStarterMembers((prev) =>
                                prev.map((item, i) =>
                                  i === index ? { ...item, roleLabel: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Role (Partner, Kid)"
                            className="w-32 sm:w-36 min-h-[44px] px-3 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-sm text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
                          />
                          {starterMembers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveStarterMember(index)}
                              aria-label="Remove person"
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5C655E] hover:text-[#B9382C] hover:bg-[#FDF2F2] transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {PRESET_GOALS.slice(0, 6).map((goal) => {
                            const active = member.goals.includes(goal);
                            return (
                              <button
                                key={goal}
                                type="button"
                                onClick={() => handleToggleStarterGoal(index, goal)}
                                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                                  active
                                    ? 'bg-[#1E5631] text-white'
                                    : 'bg-[#F2F1EC] text-[#5C655E] hover:text-[#1C211D]'
                                }`}
                              >
                                {goal}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {formError && (
                  <p className="text-sm text-[#B9382C]" role="alert">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#1E5631] text-white text-sm font-semibold hover:bg-[#164225] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
                >
                  {submitting ? 'Setting up your kitchen...' : 'Create Shared Household'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleJoinSubmit}
                className="bg-white border border-[#E4E3DC] rounded-3xl p-6 sm:p-8 space-y-6"
              >
                <div className="space-y-2">
                  <label htmlFor="invite-code" className="block text-sm font-semibold text-[#1C211D]">
                    Household Invite Code
                  </label>
                  <p className="text-xs text-[#5C655E]">
                    Ask any household member to open the Household tab on their device and share the
                    code (for example, GF-7K4M-9P2Q).
                  </p>
                  <input
                    id="invite-code"
                    type="text"
                    maxLength={20}
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="GF-XXXX-XXXX"
                    className="w-full min-h-[52px] px-4 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-base font-mono tracking-wider uppercase text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
                  />
                </div>

                {formError && (
                  <p className="text-sm text-[#B9382C]" role="alert">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#1E5631] text-white text-sm font-semibold hover:bg-[#164225] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
                >
                  {submitting ? 'Joining household...' : 'Join Shared Household'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
