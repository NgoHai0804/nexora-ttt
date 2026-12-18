// The skills the extension ships, one module per family under this folder. Each is a short, one-job guide the model
// may load on a matching site. They are seeded into the store once as source 'builtin' (spec 012), stay on until the
// user turns one off, and are guidance only — they never change the run's tools or the user's permissions. Each body
// is kept well under the store's body limit and ends with a "When to stop" section.
import { GOOGLE_COLAB_SKILLS } from './google-colab';
import { GOOGLE_SHEETS_SKILLS } from './google-sheets';
import { SKILL_AUTHORING_SKILLS } from './skill-authoring';
import type { BuiltinSkill } from './types';

export type { BuiltinSkill } from './types';

/** Every skill the extension ships, in the order the prompt lists them. */
export const BUILTIN_SKILLS: BuiltinSkill[] = [
  ...SKILL_AUTHORING_SKILLS,
  ...GOOGLE_SHEETS_SKILLS,
  ...GOOGLE_COLAB_SKILLS,
];
