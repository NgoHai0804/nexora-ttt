// The confirmation card neutralizes invisible and direction-control characters so a script cannot hide what it does.
// The layer rejects code that contains them, so the card always shows exactly the program that runs.

/* eslint-disable no-control-regex */
const INVISIBLE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u{E0000}-\u{E007F}]/u;

/** Whether the code contains a character the card would rewrite. */
export function hasInvisibleCode(code: string): boolean {
  return INVISIBLE.test(code);
}
