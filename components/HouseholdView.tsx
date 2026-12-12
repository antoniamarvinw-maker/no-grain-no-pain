'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Heart,
  Link2,
  LogOut,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { MemberEditorModal } from './MemberEditorModal';
import {
  createMemberProfile,
  deleteMemberProfile,
  leaveHousehold,
  MemberProfileInput,
  renameHousehold,
  updateMemberProfile,
} from '@/lib/household-service';
import { getAvatarColorMeta, MemberProfile } from '@/lib/types';
import { TASTE_CARDS } from '@/lib/taste-cards';

interface HouseholdViewProps {
  onStartQuizForMember: (memberId: string) => void;
}

export function HouseholdView({ onStartQuizForMember }: HouseholdViewProps) {
  const { user, household, householdId, accounts, members, logOut, setActiveHouseholdId } =
    useFirebase();
  const [editingMember, setEditingMember] = useState<MemberProfile | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [editingHouseName, setEditingHouseName] = useState(false);
  const [houseNameDraft, setHouseNameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!household || !householdId || !user) return null;

  const isOwner = household.ownerId === user.uid;

  const handleCopy = async (kind: 'code' | 'link') => {
    const text =
      kind === 'code'
        ? household.inviteCode
        : `${typeof window !== 'undefined' ? window.location.origin : ''}/?join=${household.inviteCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      setActionError('Unable to copy automatically. You can select and copy the code above.');
    }
  };

  const handleSaveHouseholdName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!houseNameDraft.trim()) return;
    setActionError(null);
    try {
      await renameHousehold(householdId, houseNameDraft.trim());
      setEditingHouseName(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to rename household.');
    }
  };

  const handleSaveMember = async (input: MemberProfileInput) => {
    if (editingMember) {
      await updateMemberProfile(householdId, editingMember.id, input);
    } else {
      await createMemberProfile(householdId, user.uid, input);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    if (members.length <= 1) {
      setActionError('Keep at least one member profile in your household.');
      return;
    }
    setActionError(null);
    try {
      await deleteMemberProfile(householdId, memberId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to remove member.');
    }
  };

  const handleLeaveHousehold = async () => {
    setActionError(null);
    try {
      await leaveHousehold(user, householdId, isOwner);
      setActiveHouseholdId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to switch household.');
    }
  };

  return (
    <div className="space-y-10">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold text-[#1C211D]">
            Household &amp; Profiles
          </h1>
          <p className="text-sm text-[#5C655E]">
            Every meal is strictly gluten-free by default. Customize each diner&apos;s goals, likes,
            and dislikes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingMember(null);
            setShowAddModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5631] text-white text-sm font-semibold hover:bg-[#164225] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Member
        </button>
      </div>

      {actionError && (
        <p className="text-sm text-[#B9382C]" role="alert">
          {actionError}
        </p>
      )}

      {/* Shared Household Access Card */}
      <section className="bg-white border border-[#E4E3DC] rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            {editingHouseName ? (
              <form onSubmit={handleSaveHouseholdName} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={houseNameDraft}
                  onChange={(e) => setHouseNameDraft(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl bg-[#FAF9F6] border border-[#1E5631] text-base font-semibold text-[#1C211D] focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#1E5631] text-white text-xs font-semibold"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHouseName(false)}
                  className="min-h-[40px] px-3 rounded-xl text-xs text-[#5C655E]"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2.5">
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1C211D]">
                  {household.name}
                </h2>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setHouseNameDraft(household.name);
                      setEditingHouseName(true);
                    }}
                    aria-label="Rename household"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5C655E] hover:text-[#1C211D] hover:bg-[#F2F1EC] transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            <p className="text-xs text-[#5C655E] tabular-nums">
              Shared Household · {accounts.length} connected{' '}
              {accounts.length === 1 ? 'account' : 'accounts'} · {members.length}{' '}
              {members.length === 1 ? 'diner profile' : 'diner profiles'}
            </p>
          </div>

          {/* Invite Code Sharing Block */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] flex items-center justify-between sm:justify-start gap-3">
              <span className="text-xs text-[#5C655E]">Invite Code</span>
              <span className="font-mono text-sm font-semibold tracking-wider text-[#1C211D] tabular-nums">
                {household.inviteCode}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('code')}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#F2F1EC] hover:bg-[#E7E5DC] text-xs font-semibold text-[#1C211D] transition-colors whitespace-nowrap"
              >
                {copiedType === 'code' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#1E5631]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Code
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleCopy('link')}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EDF3EE] hover:bg-[#DFECE1] text-xs font-semibold text-[#1E5631] transition-colors whitespace-nowrap"
              >
                {copiedType === 'link' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Connected Accounts & Account Controls */}
        <div className="pt-5 border-t border-[#ECEBE4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-[#5C655E] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-[#1C211D]">Connected devices:</span>
            {accounts.map((acc, idx) => (
              <React.Fragment key={acc.uid}>
                {idx > 0 && <span aria-hidden="true">·</span>}
                <span>
                  {acc.displayName}
                  {acc.role === 'owner' ? ' (Owner)' : ''}
                </span>
              </React.Fragment>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLeaveHousehold}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C655E] hover:text-[#1C211D] transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Switch Household
            </button>
            <button
              type="button"
              onClick={logOut}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C655E] hover:text-[#B9382C] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </section>

      {/* Dining Profiles Grid */}
      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[#1C211D]">
          Dining Member Profiles
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {members.map((member) => {
            const colorMeta = getAvatarColorMeta(member.avatarColor);
            const ratedCount =
              member.lovedItems.length + member.okayItems.length + member.hatedItems.length;
            const totalCards = TASTE_CARDS.length;
            const pct = Math.min(100, Math.round((ratedCount / totalCards) * 100));

            return (
              <article
                key={member.id}
                className="bg-white border border-[#E4E3DC] rounded-3xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-2xl ${colorMeta.bg} ${colorMeta.text} flex items-center justify-center font-[family-name:var(--font-display)] text-lg font-semibold shrink-0`}
                      >
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-[#1C211D]">{member.name}</h3>
                        <p className="text-xs text-[#5C655E]">
                          {member.roleLabel || 'Household Member'} · Strictly Gluten-Free
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMember(member);
                          setShowAddModal(true);
                        }}
                        aria-label={`Edit ${member.name}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5C655E] hover:text-[#1C211D] hover:bg-[#F2F1EC] transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {members.length > 1 && (
                        confirmDeleteId === member.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(member.id)}
                            className="min-h-[40px] px-3 rounded-xl bg-[#B9382C] text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(member.id)}
                            aria-label={`Remove ${member.name}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5C655E] hover:text-[#B9382C] hover:bg-[#FDF2F2] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Clean unboxed metadata for goals and ingredients */}
                  <div className="space-y-2.5 text-sm">
                    <div className="text-xs text-[#5C655E]">
                      <span className="font-semibold text-[#1C211D]">Goals: </span>
                      {member.goals.length > 0 ? member.goals.join(' · ') : 'No specific goals yet'}
                    </div>

                    {member.dietaryNotes && (
                      <p className="text-xs text-[#5C655E] leading-relaxed">
                        <span className="font-semibold text-[#1C211D]">Notes: </span>
                        {member.dietaryNotes}
                      </p>
                    )}

                    {(member.likedIngredients.length > 0 || member.dislikedIngredients.length > 0) && (
                      <div className="pt-1 space-y-1 text-xs">
                        {member.likedIngredients.length > 0 && (
                          <p className="text-[#1E5631]">
                            <span className="font-semibold">Loves: </span>
                            {member.likedIngredients.join(', ')}
                          </p>
                        )}
                        {member.dislikedIngredients.length > 0 && (
                          <p className="text-[#B9382C]">
                            <span className="font-semibold">Avoids: </span>
                            {member.dislikedIngredients.join(', ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Taste Profile Progress & Quick Jump */}
                <div className="pt-4 border-t border-[#ECEBE4] flex items-center justify-between gap-4">
                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#5C655E] tabular-nums">
                      <span>Taste profile</span>
                      <span>
                        {ratedCount}/{totalCards} cards
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F2F1EC] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1E5631] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartQuizForMember(member.id)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E4E3DC] hover:border-[#1E5631] text-xs font-semibold text-[#1C211D] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#1E5631]" />
                    Swipe Menu
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {showAddModal && (
        <MemberEditorModal
          initialMember={editingMember}
          onSave={handleSaveMember}
          onClose={() => {
            setShowAddModal(false);
            setEditingMember(null);
          }}
        />
      )}
    </div>
  );
}
