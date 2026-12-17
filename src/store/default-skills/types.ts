// A skill the extension ships: the same fields the store saves, without an id or state.
export interface BuiltinSkill {
  name: string;
  description: string;
  body: string;
  userInvocable: boolean;
  modelInvocable: boolean;
  /** The sites (siteOf keys) it applies to. */
  siteScope: string[];
}
