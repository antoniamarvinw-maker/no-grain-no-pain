'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Heart, Users, Utensils } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { MealGeneratorView } from './MealGeneratorView';
import { SwipeQuizView } from './SwipeQuizView';
import { FavoritesView } from './FavoritesView';
import { HouseholdView } from './HouseholdView';
import { ActiveTab } from '@/lib/types';

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; Icon: React.ElementType }[] = [
  { id: 'generator', label: 'Meal Ideas', shortLabel: 'Ideas', Icon: Utensils },
  { id: 'quiz', label: 'Taste Quiz', shortLabel: 'Swipe', Icon: Heart },
  { id: 'favorites', label: 'Favorites', shortLabel: 'Favorites', Icon: Bookmark },
  { id: 'household', label: 'Household', shortLabel: 'Household', Icon: Users },
];

export function AppShell() {
  const { household, members, savedMeals } = useFirebase();
  const [activeTab, setActiveTab] = useState<ActiveTab>('generator');
  const [quizMemberId, setQuizMemberId] = useState<string>('');

  const favoritesCount = savedMeals.filter((m) => m.isFavorite && m.rating === 'up').length;

  const handleStartQuizForMember = (memberId: string) => {
    setQuizMemberId(memberId);
    setActiveTab('quiz');
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C211D] flex flex-col">
      {/* Top Bar: Strict 3-Zone Top Bar Contract on desktop; compact 52px bar on mobile */}
      <header className="sticky top-0 z-30 w-full border-b border-[#E4E3DC] bg-[#FAF9F6]/92 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-13 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className="font-[family-name:var(--font-display)] text-lg md:text-xl font-semibold tracking-tight text-[#1C211D] whitespace-nowrap shrink-0"
          >
            Grainfree Table
          </button>

          {/* Zone 2: 4 Clean Single-Line Text Nav Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#1C211D] font-semibold' : 'text-[#5C655E] hover:text-[#1C211D]'
                  }`}
                >
                  <span>
                    {label}
                    {id === 'favorites' && favoritesCount > 0 ? ` (${favoritesCount})` : ''}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-[#1E5631]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('household')}
              className="min-h-[38px] max-w-[165px] px-3.5 py-1.5 rounded-xl bg-white border border-[#E4E3DC] hover:border-[#1E5631] text-xs font-semibold text-[#1C211D] truncate transition-colors whitespace-nowrap shrink-0"
            >
              {household?.name || 'Household'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas (extra bottom padding on mobile for ergonomic bottom tab bar) */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 pt-6 pb-24 md:py-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'generator' && <MealGeneratorView />}
            {activeTab === 'quiz' && (
              <SwipeQuizView
                selectedMemberId={quizMemberId || members[0]?.id || ''}
                onSelectMember={setQuizMemberId}
              />
            )}
            {activeTab === 'favorites' && (
              <FavoritesView onGoToGenerator={() => setActiveTab('generator')} />
            )}
            {activeTab === 'household' && (
              <HouseholdView onStartQuizForMember={handleStartQuizForMember} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Ergonomic Natural Thumb Zone, <= 15% combined sticky height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E3DC]"
      >
        <div className="grid grid-cols-4 items-center h-16">
          {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#1E5631]' : 'text-[#5C655E]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-[11px] font-medium tracking-tight leading-none whitespace-nowrap">
                  {shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
