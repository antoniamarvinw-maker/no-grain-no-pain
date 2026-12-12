'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, PanInfo } from 'motion/react';
import {
  Check,
  Heart,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  ThumbsDown,
  Undo2,
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { TASTE_CARD_MAP, TASTE_CARDS } from '@/lib/taste-cards';
import {
  clearMemberSkippedCards,
  saveMemberSwipeAnswer,
  undoMemberSwipeCard,
} from '@/lib/household-service';
import { getAvatarColorMeta, SwipeChoice } from '@/lib/types';

interface SwipeQuizViewProps {
  selectedMemberId: string;
  onSelectMember: (id: string) => void;
}

export function SwipeQuizView({
  selectedMemberId,
  onSelectMember,
}: SwipeQuizViewProps) {
  const { householdId, members } = useFirebase();
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | 'up' | 'down'>('right');
  const [lastSwipe, setLastSwipe] = useState<{
    memberId: string;
    cardId: string;
  } | null>(null);
  const [showReviewPanel, setShowReviewPanel] = useState(false);
  const [busy, setBusy] = useState(false);

  const activeMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? members[0] ?? null,
    [members, selectedMemberId]
  );

  const remainingCards = useMemo(() => {
    if (!activeMember) return [];
    const answered = new Set([
      ...activeMember.lovedItems,
      ...activeMember.okayItems,
      ...activeMember.hatedItems,
      ...activeMember.skippedItems,
    ]);
    return TASTE_CARDS.filter((card) => !answered.has(card.id));
  }, [activeMember]);

  const currentCard = remainingCards[0] ?? null;

  if (!activeMember || !householdId) {
    return (
      <div className="bg-white border border-[#E4E3DC] rounded-3xl p-8 text-center text-sm text-[#5C655E]">
        Add a household member first to start building their taste profile.
      </div>
    );
  }

  const ratedCount =
    activeMember.lovedItems.length +
    activeMember.okayItems.length +
    activeMember.hatedItems.length;

  const handleAnswer = async (choice: SwipeChoice) => {
    if (!currentCard || busy) return;
    setExitDirection(
      choice === 'love'
        ? 'right'
        : choice === 'hate'
          ? 'left'
          : choice === 'okay'
            ? 'up'
            : 'down'
    );
    setLastSwipe({ memberId: activeMember.id, cardId: currentCard.id });
    setBusy(true);
    try {
      await saveMemberSwipeAnswer(householdId, activeMember, currentCard.id, choice);
    } finally {
      setBusy(false);
    }
  };

  const handleChangeExisting = async (cardId: string, nextChoice: SwipeChoice) => {
    if (busy) return;
    setBusy(true);
    try {
      await saveMemberSwipeAnswer(householdId, activeMember, cardId, nextChoice);
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    if (!lastSwipe || lastSwipe.memberId !== activeMember.id || busy) return;
    setBusy(true);
    try {
      await undoMemberSwipeCard(householdId, activeMember, lastSwipe.cardId);
      setLastSwipe(null);
    } finally {
      setBusy(false);
    }
  };

  const handleRevisitSkipped = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await clearMemberSkippedCards(householdId, activeMember);
    } finally {
      setBusy(false);
    }
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x > 85) {
      handleAnswer('love');
    } else if (info.offset.x < -85) {
      handleAnswer('hate');
    } else if (info.offset.y < -85) {
      handleAnswer('okay');
    }
  };

  const exitVariants = {
    right: { x: 260, opacity: 0, rotate: 8 },
    left: { x: -260, opacity: 0, rotate: -8 },
    up: { y: -140, opacity: 0 },
    down: { y: 120, opacity: 0 },
  };

  return (
    <div className="space-y-8">
      {/* Header + Member Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold text-[#1C211D]">
            Taste Swipe Menu
          </h1>
          <p className="text-sm text-[#5C655E]">
            Quickfire cards for meal styles and love-it-or-hate-it ingredients. Every answer saves
            immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowReviewPanel((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#E4E3DC] hover:border-[#1E5631] text-xs font-semibold text-[#1C211D] transition-colors whitespace-nowrap self-start md:self-auto"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#1E5631]" />
          {showReviewPanel ? 'Back to Swipe Deck' : `Review Answers (${ratedCount})`}
        </button>
      </div>

      {/* Member Selector Row */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {members.map((member) => {
          const active = member.id === activeMember.id;
          const color = getAvatarColorMeta(member.avatarColor);
          const count =
            member.lovedItems.length + member.okayItems.length + member.hatedItems.length;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => {
                onSelectMember(member.id);
                setLastSwipe(null);
              }}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium flex items-center gap-2.5 transition-all whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1C211D] text-white border-[#1C211D]'
                  : 'bg-white text-[#1C211D] border-[#E4E3DC] hover:border-[#B7B6AC]'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-lg text-xs font-semibold flex items-center justify-center ${
                  active ? 'bg-white/20 text-white' : `${color.bg} ${color.text}`
                }`}
              >
                {member.name.charAt(0).toUpperCase()}
              </span>
              <span>{member.name}</span>
              <span
                className={`text-xs tabular-nums ${active ? 'text-white/75' : 'text-[#5C655E]'}`}
              >
                {count}/{TASTE_CARDS.length}
              </span>
            </button>
          );
        })}
      </div>

      {showReviewPanel ? (
        /* Review & Edit All Rated Cards */
        <div className="bg-white border border-[#E4E3DC] rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[#1C211D]">
                {activeMember.name}&apos;s Saved Taste Answers
              </h2>
              <p className="text-xs text-[#5C655E] mt-0.5 tabular-nums">
                {activeMember.lovedItems.length} Loved · {activeMember.okayItems.length} Okay ·{' '}
                {activeMember.hatedItems.length} Hated · {activeMember.skippedItems.length} Skipped
              </p>
            </div>
            {activeMember.skippedItems.length > 0 && (
              <button
                type="button"
                onClick={handleRevisitSkipped}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#F2F1EC] hover:bg-[#E7E5DC] text-xs font-semibold text-[#1C211D] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Re-queue Skipped ({activeMember.skippedItems.length})
              </button>
            )}
          </div>

          <div className="divide-y divide-[#ECEBE4]">
            {TASTE_CARDS.map((card) => {
              const currentRating: SwipeChoice | null = activeMember.lovedItems.includes(card.id)
                ? 'love'
                : activeMember.okayItems.includes(card.id)
                  ? 'okay'
                  : activeMember.hatedItems.includes(card.id)
                    ? 'hate'
                    : activeMember.skippedItems.includes(card.id)
                      ? 'skip'
                      : null;

              return (
                <div
                  key={card.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1C211D]">{card.title}</p>
                    <p className="text-xs text-[#5C655E]">{card.category}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { key: 'hate', label: 'Hate', activeClass: 'bg-[#B9382C] text-white' },
                        { key: 'skip', label: 'Skip', activeClass: 'bg-[#5C655E] text-white' },
                        { key: 'okay', label: 'Okay', activeClass: 'bg-[#3B4A43] text-white' },
                        { key: 'love', label: 'Love', activeClass: 'bg-[#1E5631] text-white' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={busy}
                        onClick={() => handleChangeExisting(card.id, opt.key)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                          currentRating === opt.key
                            ? opt.activeClass
                            : 'bg-[#F2F1EC] text-[#5C655E] hover:text-[#1C211D]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Main Quickfire Swipe Deck + Live Taste Summary */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Swipe Deck Column */}
          <div className="lg:col-span-7 space-y-5">
            {/* Clean Progress Line */}
            <div className="flex items-center justify-between text-xs text-[#5C655E] tabular-nums">
              <span>
                Swiping for <strong className="text-[#1C211D]">{activeMember.name}</strong> ·{' '}
                {remainingCards.length} left
              </span>
              {lastSwipe && lastSwipe.memberId === activeMember.id && (
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E5631] hover:underline"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo last
                </button>
              )}
            </div>

            {currentCard ? (
              <div className="space-y-5">
                {/* Interactive Single Card Stage */}
                <div className="relative min-h-[290px] sm:min-h-[320px]">
                  {remainingCards[1] && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-4 top-3 bottom-[-10px] rounded-3xl bg-[#F2F1EC] border border-[#E4E3DC]"
                    />
                  )}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${activeMember.id}-${currentCard.id}`}
                      drag="x"
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.45}
                      onDragEnd={handleDragEnd}
                      initial={{ opacity: 0, scale: 0.96, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={exitVariants[exitDirection]}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="relative z-10 min-h-[290px] sm:min-h-[320px] bg-white border border-[#E4E3DC] rounded-3xl p-7 sm:p-10 flex flex-col justify-between cursor-grab active:cursor-grabbing select-none"
                    >
                      <div className="flex items-center justify-between text-xs text-[#5C655E]">
                        <span>{currentCard.category}</span>
                        <span className="tabular-nums">
                          Card {TASTE_CARDS.length - remainingCards.length + 1} of{' '}
                          {TASTE_CARDS.length}
                        </span>
                      </div>

                      <div className="my-6 space-y-3">
                        <h2 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-semibold text-[#1C211D] leading-tight">
                          {currentCard.title}
                        </h2>
                        <p className="text-sm sm:text-base text-[#5C655E] leading-relaxed max-w-md">
                          {currentCard.subtitle}
                        </p>
                      </div>

                      <p className="text-xs text-[#8A928C]">
                        Drag right for Love, left for Hate, or tap a button below
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Ergonomic 4-Option One-Handed Action Row */}
                <div className="grid grid-cols-4 gap-2.5 sm:gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAnswer('hate')}
                    className="min-h-[60px] rounded-2xl border border-[#F1D5D3] bg-[#FDF6F5] hover:bg-[#F9E6E4] active:scale-[0.98] text-[#B9382C] flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <ThumbsDown className="w-5 h-5" />
                    <span className="text-xs font-semibold">Hate</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAnswer('skip')}
                    className="min-h-[60px] rounded-2xl border border-[#E4E3DC] bg-white hover:bg-[#F2F1EC] active:scale-[0.98] text-[#5C655E] flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <SkipForward className="w-5 h-5" />
                    <span className="text-xs font-semibold">Skip</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAnswer('okay')}
                    className="min-h-[60px] rounded-2xl border border-[#D8DFDA] bg-[#F5F8F6] hover:bg-[#E9F0EB] active:scale-[0.98] text-[#3B4A43] flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <Check className="w-5 h-5" />
                    <span className="text-xs font-semibold">Okay</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAnswer('love')}
                    className="min-h-[60px] rounded-2xl bg-[#1E5631] hover:bg-[#164225] active:scale-[0.98] text-white flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <Heart className="w-5 h-5" />
                    <span className="text-xs font-semibold">Love</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Completed Deck State */
              <div className="bg-white border border-[#E4E3DC] rounded-3xl p-8 sm:p-10 text-center space-y-5">
                <div className="w-12 h-12 rounded-2xl bg-[#EDF3EE] text-[#1E5631] flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1C211D]">
                    {activeMember.name}&apos;s taste profile is up to date
                  </h2>
                  <p className="text-sm text-[#5C655E] max-w-md mx-auto">
                    All {TASTE_CARDS.length} quickfire cards have been answered. Meal ideas for{' '}
                    {activeMember.name} will automatically reflect these preferences.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {activeMember.skippedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleRevisitSkipped}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5631] text-white text-sm font-semibold hover:bg-[#164225] transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Revisit {activeMember.skippedItems.length} Skipped Cards
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowReviewPanel(true)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F2F1EC] text-[#1C211D] text-sm font-semibold hover:bg-[#E7E5DC] transition-colors"
                  >
                    Edit Saved Answers
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Taste Profile Summary */}
          <aside className="lg:col-span-5 bg-white border border-[#E4E3DC] rounded-3xl p-6 space-y-5">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[#1C211D]">
                {activeMember.name}&apos;s Taste Snapshot
              </h3>
              <p className="text-xs text-[#5C655E] mt-0.5 tabular-nums">
                {activeMember.lovedItems.length} loved · {activeMember.okayItems.length} okay ·{' '}
                {activeMember.hatedItems.length} hated
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#1E5631]">Loves</p>
                <p className="text-[#5C655E] leading-relaxed">
                  {activeMember.lovedItems.length > 0
                    ? activeMember.lovedItems
                        .map((id) => TASTE_CARD_MAP[id]?.title ?? id)
                        .join(' · ')
                    : 'Swipe Love on dishes or ingredients you crave.'}
                </p>
              </div>

              <div className="pt-3 border-t border-[#ECEBE4] space-y-1">
                <p className="font-semibold text-[#3B4A43]">Okay With</p>
                <p className="text-[#5C655E] leading-relaxed">
                  {activeMember.okayItems.length > 0
                    ? activeMember.okayItems
                        .map((id) => TASTE_CARD_MAP[id]?.title ?? id)
                        .join(' · ')
                    : 'Good everyday options show up here.'}
                </p>
              </div>

              <div className="pt-3 border-t border-[#ECEBE4] space-y-1">
                <p className="font-semibold text-[#B9382C]">Hates / Smart-Swap Triggers</p>
                <p className="text-[#5C655E] leading-relaxed">
                  {activeMember.hatedItems.length > 0
                    ? activeMember.hatedItems
                        .map((id) => TASTE_CARD_MAP[id]?.title ?? id)
                        .join(' · ')
                    : 'When one person hates an ingredient another loves, the generator creates easy side-swap tips.'}
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
