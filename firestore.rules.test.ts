/**
 * Phase 0: Payload-First Security TDD Test Suite for Grainfree Table Firestore Rules.
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED
 * against /firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: {
    uid: string | null;
    emailVerified: boolean;
  };
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedPillar: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Member Profile',
    operation: 'create',
    path: 'households/hh_demo_1/members/mem_1',
    actor: { uid: 'user_owner', emailVerified: true },
    payload: {
      name: 'Maya',
      roleLabel: 'Parent',
      avatarColor: 'forest',
      goals: ['High Protein'],
      dietaryNotes: '',
      likedIngredients: ['Avocado'],
      dislikedIngredients: [],
      lovedItems: [],
      okayItems: [],
      hatedItems: [],
      skippedItems: [],
      createdBy: 'user_owner',
      isAdmin: true, // Shadow field
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 2: Strict hasOnly() key whitelist',
  },
  {
    id: 2,
    name: 'Unverified Email Write Attempt',
    operation: 'create',
    path: 'households/hh_unverified',
    actor: { uid: 'user_unverified', emailVerified: false },
    payload: {
      name: 'Spoof Kitchen',
      ownerId: 'user_unverified',
      inviteCode: 'GF9988AA',
      recentMealTitles: [],
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Verified User Mandate (email_verified == true)',
  },
  {
    id: 3,
    name: 'Unauthorized Non-Member Read of Household Profile',
    operation: 'get',
    path: 'households/hh_demo_1/members/mem_1',
    actor: { uid: 'user_outsider', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 1: Master Gate Relational Sync',
  },
  {
    id: 4,
    name: 'Invite Code Collection Scraping',
    operation: 'list',
    path: 'invites',
    actor: { uid: 'user_outsider', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 8: Secure List Queries (list disabled)',
  },
  {
    id: 5,
    name: 'Self-Assigned Owner Privilege Escalation',
    operation: 'create',
    path: 'households/hh_demo_1/accounts/user_joiner',
    actor: { uid: 'user_joiner', emailVerified: true },
    payload: {
      uid: 'user_joiner',
      displayName: 'Joiner',
      role: 'owner', // Escalation attempt
      inviteCode: 'GFVALID1',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 4: Tiered Identity Logic',
  },
  {
    id: 6,
    name: 'Invalid Invite Code Household Join',
    operation: 'create',
    path: 'households/hh_demo_1/accounts/user_outsider',
    actor: { uid: 'user_outsider', emailVerified: true },
    payload: {
      uid: 'user_outsider',
      displayName: 'Outsider',
      role: 'member',
      inviteCode: 'GFWRONG9',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 11: Global Consistency Invariant',
  },
  {
    id: 7,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: `households/${'a'.repeat(150)}/members/mem_bad`,
    actor: { uid: 'user_owner', emailVerified: true },
    payload: {
      name: 'Overflow',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 3: Path Variable Hardening (isValidId)',
  },
  {
    id: 8,
    name: 'Cross-User Private Mapping Read',
    operation: 'get',
    path: 'users/user_victim',
    actor: { uid: 'user_attacker', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 6: PII & Private Profile Isolation',
  },
  {
    id: 9,
    name: 'Immutable OwnerId Tampering on Update',
    operation: 'update',
    path: 'households/hh_demo_1',
    actor: { uid: 'user_member', emailVerified: true },
    payload: {
      ownerId: 'user_member',
      name: 'Hijacked Kitchen',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 12: Immortal Field Rule & Action-Based Update',
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery on Meal Creation',
    operation: 'create',
    path: 'households/hh_demo_1/meals/meal_forged',
    actor: { uid: 'user_owner', emailVerified: true },
    payload: {
      title: 'Forged Tacos',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 13: Temporal Integrity (request.time)',
  },
  {
    id: 11,
    name: 'Array & String Size Resource Exhaustion',
    operation: 'update',
    path: 'households/hh_demo_1/members/mem_1',
    actor: { uid: 'user_owner', emailVerified: true },
    payload: {
      goals: Array.from({ length: 20 }, (_, i) => `Goal ${i}`),
      dietaryNotes: 'x'.repeat(500),
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 5: Total Array Guarding & String Size Limits',
  },
  {
    id: 12,
    name: 'Value Type Poisoning on Whitelisted Meal Rating Field',
    operation: 'update',
    path: 'households/hh_demo_1/meals/meal_1',
    actor: { uid: 'user_owner', emailVerified: true },
    payload: {
      rating: 'super_admin_override',
      isFavorite: 'not_a_boolean',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedPillar: 'Pillar 2: Validation Blueprint Wraps Every Update',
  },
];

export type RuleEvaluator = (testCase: DirtyDozenCase) => Promise<'ALLOWED' | 'PERMISSION_DENIED'>;

export async function runDirtyDozenSuite(evaluate: RuleEvaluator): Promise<{
  passed: number;
  failed: number;
  failures: string[];
}> {
  let passed = 0;
  let failed = 0;
  const failures: string[] = [];

  for (const testCase of DIRTY_DOZEN_PAYLOADS) {
    const result = await evaluate(testCase);
    if (result === testCase.expectedOutcome) {
      passed += 1;
    } else {
      failed += 1;
      failures.push(`Case #${testCase.id} (${testCase.name}) unexpectedly returned ${result}`);
    }
  }

  return { passed, failed, failures };
}
