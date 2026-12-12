'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Plus, X } from 'lucide-react';
import {
  AVATAR_COLORS,
  AvatarColor,
  MemberProfile,
  PRESET_GOALS,
} from '@/lib/types';
import { MemberProfileInput } from '@/lib/household-service';

interface MemberEditorModalProps {
  initialMember?: MemberProfile | null;
  onSave: (input: MemberProfileInput) => Promise<void>;
  onClose: () => void;
}

export function MemberEditorModal({
  initialMember,
  onSave,
  onClose,
}: MemberEditorModalProps) {
  const [name, setName] = useState(initialMember?.name ?? '');
  const [roleLabel, setRoleLabel] = useState(initialMember?.roleLabel ?? '');
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(
    initialMember?.avatarColor ?? 'forest'
  );
  const [goals, setGoals] = useState<string[]>(initialMember?.goals ?? []);
  const [customGoal, setCustomGoal] = useState('');
  const [dietaryNotes, setDietaryNotes] = useState(initialMember?.dietaryNotes ?? '');
  const [likedIngredients, setLikedIngredients] = useState<string[]>(
    initialMember?.likedIngredients ?? []
  );
  const [dislikedIngredients, setDislikedIngredients] = useState<string[]>(
    initialMember?.dislikedIngredients ?? []
  );
  const [likedDraft, setLikedDraft] = useState('');
  const [dislikedDraft, setDislikedDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleGoal = (goal: string) => {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal].slice(0, 12)
    );
  };

  const addCustomGoal = () => {
    const clean = customGoal.trim().slice(0, 40);
    if (!clean) return;
    if (!goals.some((g) => g.toLowerCase() === clean.toLowerCase()) && goals.length < 12) {
      setGoals((prev) => [...prev, clean]);
    }
    setCustomGoal('');
  };

  const addIngredient = (kind: 'like' | 'dislike') => {
    const raw = kind === 'like' ? likedDraft : dislikedDraft;
    const parts = raw
      .split(',')
      .map((s) => s.trim().slice(0, 40))
      .filter(Boolean);
    if (parts.length === 0) return;

    if (kind === 'like') {
      setLikedIngredients((prev) => {
        const merged = [...prev];
        for (const p of parts) {
          if (!merged.some((x) => x.toLowerCase() === p.toLowerCase()) && merged.length < 40) {
            merged.push(p);
          }
        }
        return merged;
      });
      setLikedDraft('');
    } else {
      setDislikedIngredients((prev) => {
        const merged = [...prev];
        for (const p of parts) {
          if (!merged.some((x) => x.toLowerCase() === p.toLowerCase()) && merged.length < 40) {
            merged.push(p);
          }
        }
        return merged;
      });
      setDislikedDraft('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Please enter a name for this household member.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        roleLabel: roleLabel.trim(),
        avatarColor,
        goals,
        dietaryNotes: dietaryNotes.trim(),
        likedIngredients,
        dislikedIngredients,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save member profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl border border-[#E4E3DC] max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#ECEBE4] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="member-modal-title"
              className="font-[family-name:var(--font-display)] text-xl font-semibold text-[#1C211D]"
            >
              {initialMember ? `Edit ${initialMember.name}` : 'Add Household Member'}
            </h2>
            <p className="text-xs text-[#5C655E] mt-0.5">
              Strictly gluten-free by default · Personal goals &amp; ingredient notes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5C655E] hover:text-[#1C211D] hover:bg-[#F2F1EC] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form id="member-editor-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Name & Role */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="member-name" className="block text-xs font-semibold text-[#1C211D]">
                Name
              </label>
              <input
                id="member-name"
                type="text"
                maxLength={50}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Alex"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-sm text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="member-role" className="block text-xs font-semibold text-[#1C211D]">
                Role (optional)
              </label>
              <input
                id="member-role"
                type="text"
                maxLength={30}
                value={roleLabel}
                onChange={(e) => setRoleLabel(e.target.value)}
                placeholder="Partner, Kid, Roommate"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-sm text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
              />
            </div>
          </div>

          {/* Avatar Accent */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#1C211D]">Profile Color</span>
            <div className="flex items-center gap-2.5 flex-wrap">
              {AVATAR_COLORS.map((color) => {
                const selected = avatarColor === color.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => setAvatarColor(color.id)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                      selected
                        ? 'border-[#1C211D] bg-[#FAF9F6] text-[#1C211D]'
                        : 'border-[#E4E3DC] bg-white text-[#5C655E] hover:border-[#C5C3B8]'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${color.bg}`} />
                    {color.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nutritional Goals */}
          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-[#1C211D]">
              Personal Food &amp; Nutritional Goals
            </span>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...PRESET_GOALS, ...goals])).map((goal) => {
                const active = goals.includes(goal);
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => toggleGoal(goal)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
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
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={40}
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomGoal();
                  }
                }}
                placeholder="Add custom goal (e.g., Iron-rich, Low FODMAP)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-xs text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
              />
              <button
                type="button"
                onClick={addCustomGoal}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F2F1EC] hover:bg-[#E7E5DC] text-xs font-semibold text-[#1C211D] transition-colors whitespace-nowrap"
              >
                Add
              </button>
            </div>
          </div>

          {/* Custom Dietary Notes */}
          <div className="space-y-1.5">
            <label htmlFor="dietary-notes" className="block text-xs font-semibold text-[#1C211D]">
              Custom Dietary Notes
            </label>
            <textarea
              id="dietary-notes"
              rows={2}
              maxLength={300}
              value={dietaryNotes}
              onChange={(e) => setDietaryNotes(e.target.value)}
              placeholder="e.g., Prefers mild flavors, avoids shellfish, loves crunchy salads"
              className="w-full p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-sm text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631] resize-none"
            />
          </div>

          {/* Liked Ingredients */}
          <div className="space-y-2">
            <label htmlFor="liked-input" className="block text-xs font-semibold text-[#1C211D]">
              Favorite Ingredients
            </label>
            <div className="flex items-center gap-2">
              <input
                id="liked-input"
                type="text"
                value={likedDraft}
                onChange={(e) => setLikedDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addIngredient('like');
                  }
                }}
                placeholder="Add ingredients (comma-separated, e.g. salmon, lime, basil)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-xs text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
              />
              <button
                type="button"
                onClick={() => addIngredient('like')}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#EDF3EE] text-[#1E5631] hover:bg-[#DFECE1] transition-colors"
                aria-label="Add liked ingredient"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {likedIngredients.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {likedIngredients.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      setLikedIngredients((prev) => prev.filter((x) => x !== item))
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EDF3EE] text-[#1E5631] text-xs font-medium hover:bg-[#DFECE1] transition-colors"
                  >
                    <span>{item}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Disliked Ingredients */}
          <div className="space-y-2">
            <label htmlFor="disliked-input" className="block text-xs font-semibold text-[#1C211D]">
              Disliked or Avoided Ingredients
            </label>
            <div className="flex items-center gap-2">
              <input
                id="disliked-input"
                type="text"
                value={dislikedDraft}
                onChange={(e) => setDislikedDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addIngredient('dislike');
                  }
                }}
                placeholder="Add dislikes (comma-separated, e.g. mushrooms, olives)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] text-xs text-[#1C211D] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/25 focus:border-[#1E5631]"
              />
              <button
                type="button"
                onClick={() => addIngredient('dislike')}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#FDF2F2] text-[#B9382C] hover:bg-[#F9E3E2] transition-colors"
                aria-label="Add disliked ingredient"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {dislikedIngredients.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {dislikedIngredients.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      setDislikedIngredients((prev) => prev.filter((x) => x !== item))
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FDF2F2] text-[#B9382C] text-xs font-medium hover:bg-[#F9E3E2] transition-colors"
                  >
                    <span>{item}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="text-sm text-[#B9382C]" role="alert">
              {error}
            </p>
          )}
        </form>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#ECEBE4] bg-[#FAF9F6] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#5C655E] hover:text-[#1C211D] transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="member-editor-form"
            disabled={saving}
            className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1E5631] text-white text-sm font-semibold hover:bg-[#164225] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {saving ? 'Saving...' : initialMember ? 'Save Changes' : 'Add Member'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
