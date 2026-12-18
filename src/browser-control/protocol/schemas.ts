// Request schemas of the protocol. Every request is plain JSON, so a later MCP bridge can forward calls unchanged and
// generate its tool definitions from these schemas.
import { z } from 'zod';

const ref = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z]+\d+$/, 'A ref is a label from the latest observation, such as "e12"')
  .describe('A ref from the latest observation, such as "e12"');

export const RefTargetSchema = z.strictObject({ ref });
export const SemanticTargetSchema = z.strictObject({
  role: z.string().min(1).describe('Accessibility role, such as "button" or "link"'),
  name: z.string().optional().describe('Accessible name; matched exactly after whitespace is collapsed'),
  nth: z.number().int().min(0).optional().describe('Zero-based index among the matches, in document order'),
  within: ref.optional().describe('Only match inside the element with this ref'),
});
export const SelectorTargetSchema = z.strictObject({
  selector: z.string().min(1).describe('CSS selector (capability "selector")'),
});
export const PointTargetSchema = z.strictObject({
  x: z.number().describe('CSS pixels of the last screenshot (capability "vision")'),
  y: z.number(),
});
export const TargetSchema = z
  .union([RefTargetSchema, SemanticTargetSchema, SelectorTargetSchema, PointTargetSchema])
  .describe('The element to act on: a ref, or a role and name that must match exactly one element');

export const ExpectationSchema = z
  .strictObject({
    url: z.string().optional().describe('The page URL contains this text'),
    text: z.string().optional().describe('This text is on the page'),
    textGone: z.string().optional().describe('This text is no longer on the page'),
    value: z.string().optional().describe("The target's value equals this"),
    checked: z.boolean().optional().describe('The target is checked (true) or unchecked (false)'),
    gone: z.boolean().optional().describe('The target is no longer in the page'),
  })
  .describe('A postcondition checked after the action settles; omit fields you do not mean to check');

type ExpectationInput = z.infer<typeof ExpectationSchema> & { newDocument?: boolean };

/**
 * Drops the empty defaults some models fill into every optional property (`url: ""`, `checked: false`, ...), so only
 * conditions the caller meant to check remain; an expectation with nothing left is absent.
 */
export function cleanExpectation(expect: ExpectationInput): ExpectationInput | undefined {
  const out: ExpectationInput = {};
  for (const key of ['url', 'text', 'textGone', 'value'] as const) {
    const value = expect[key];
    if (typeof value === 'string' && value.trim() !== '') out[key] = value;
  }
  const filler = (['url', 'text', 'textGone'] as const).some(k => expect[k] === '');
  if (expect.checked === true || (expect.checked === false && !filler)) out.checked = expect.checked;
  if (expect.gone === true || (expect.gone === false && !filler)) out.gone = expect.gone;
  if (expect.newDocument === true) out.newDocument = true;
  return Object.keys(out).length ? out : undefined;
}

/**
 * Some models fill a read's `regionName` alongside the `ref` they chose. `ref` is the more specific anchor, so it wins
 * and the extra `regionName` is dropped; the read is read-only and nothing on the page changes.
 */
export function cleanReadArgs<T extends { ref?: string; regionName?: string; [key: string]: unknown }>(args: T): T {
  if (typeof args.ref !== 'string' || !args.ref || args.regionName === undefined) return args;
  const out = { ...args };
  delete out.regionName;
  return out;
}

export const ObserveSchema = z.enum(['none', 'diff', 'full']).describe('Page state to return with the result');

const readCommon = {
  tabId: z.number().int().optional().describe("Default: the session's active tab"),
  intent: z
    .string()
    .max(500)
    .optional()
    .describe('Human-readable purpose, shown to the user and kept in the audit log'),
  // Positive: Puppeteer reads a navigation timeout of 0 as no deadline at all.
  timeoutMs: z.number().int().min(1).max(120_000).optional(),
};
const actionCommon = {
  ...readCommon,
  expect: ExpectationSchema.optional(),
  observe: ObserveSchema.optional(),
};

export const SnapshotArgsSchema = z.strictObject({
  ...readCommon,
  scope: ref
    .optional()
    .describe('Omit for the whole tab or first observation. Only use a subtree ref shown on this tab.'),
  mode: z
    .enum(['interactive', 'all'])
    .optional()
    .describe('"interactive" prints only actionable elements and their containers'),
  window: z.enum(['viewport', 'near', 'page']).optional().describe('How much of the page to print'),
});

export const FindArgsSchema = z.strictObject({
  ...readCommon,
  role: z.string().optional(),
  name: z.string().optional().describe('Substring of the accessible name, case-insensitive'),
  text: z.string().optional().describe('Substring of the element’s name or value, case-insensitive'),
  within: ref.optional().describe('Omit to search the whole tab. Otherwise use a ref shown on this tab.'),
  limit: z.number().int().min(1).max(200).optional(),
});

export const ReadArgsSchema = z.strictObject({
  ...readCommon,
  ref: ref.optional().describe('Omit for page text. Only supply a ref shown on this tab to read one element.'),
  dialogOnly: z.boolean().optional().describe('Read the single observed dialog or alertdialog. Omit ref.'),
  regionName: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .optional()
    .describe('Exact accessible name of a region in the outline. Omit ref and dialogOnly.'),
  format: z.enum(['markdown', 'text']).default('markdown'),
  maxChars: z.number().int().min(100).max(200_000).optional(),
  offset: z.number().int().min(0).optional().describe('Character offset to continue from'),
});

export const ScreenshotArgsSchema = z.strictObject({
  ...readCommon,
  clip: z
    .strictObject({
      x: z.number().min(0).max(10_000_000),
      y: z.number().min(0).max(10_000_000),
      width: z.number().min(1).max(8192),
      height: z.number().min(1).max(8192),
    })
    .optional()
    .describe(
      'Omit for the entire visible tab. For a detail only, give a rectangle in page CSS pixels. Overrides fullPage and ref.',
    ),
  ref: ref.optional().describe('Omit for viewport or fullPage. Only supply a ref shown on this tab for one element.'),
  fullPage: z.boolean().optional().describe('Capture the entire page. Omit ref.'),
  labels: z.boolean().optional().describe('Draw ref labels over actionable elements'),
  scale: z
    .number()
    .min(1)
    .max(4)
    .optional()
    .describe(
      'Zoom 1–4. Supply clip coordinates, a ref whose box sets the coordinates, or fullPage starting at (0,0).',
    ),
});

/** Choose one capture area before looking up a ref, including when selecting the tab for the border. */
export function cleanScreenshotArgs(input: Record<string, unknown>) {
  const args = { ...input };
  const ignored: string[] = [];
  if (args.clip && args.fullPage === true) {
    delete args.fullPage;
    ignored.push('fullPage');
  }
  if ((args.clip || args.fullPage === true) && args.ref !== undefined) {
    delete args.ref;
    ignored.push('ref');
  }
  const mode = args.clip ? 'clip' : args.fullPage ? 'fullPage' : args.ref ? 'ref' : 'viewport';
  return { args, mode, ignored };
}

const MAX_CLICK_TIMEOUT_MS = 15_000;

// Older models may still send the shared timeout of 120 seconds.
export const ClickTimeoutSchema = z
  .preprocess(
    value => (typeof value === 'number' && Number.isSafeInteger(value) ? Math.min(value, MAX_CLICK_TIMEOUT_MS) : value),
    z.number().int().min(1).max(MAX_CLICK_TIMEOUT_MS),
  )
  .optional();

export const ClickArgsSchema = z.strictObject({
  ...actionCommon,
  timeoutMs: ClickTimeoutSchema.describe(
    'Prefer 5000 ms (5 seconds). Omit timeoutMs to use this default. Increase only for a known slow control, up to 15000 ms. Do not wait longer for a blocking dialog.',
  ),
  expect: ExpectationSchema.extend({
    newDocument: z
      .boolean()
      .optional()
      .describe(
        'True only when the click loads or reloads the main-frame document; omit or false for an in-page update such as a panel, overlay or badge.',
      ),
  }).optional(),
  target: TargetSchema,
  button: z.enum(['left', 'right', 'middle']).optional(),
  count: z.number().int().min(1).max(15).optional(),
  modifiers: z.array(z.enum(['Alt', 'Control', 'Meta', 'Shift'])).optional(),
});

export const SetArgsSchema = z.strictObject({
  ...actionCommon,
  target: TargetSchema,
  value: z.union([z.string(), z.boolean(), z.array(z.string())]),
  submit: z.boolean().optional().describe('Press Enter after setting the value'),
});

export const FillFormArgsSchema = z.strictObject({
  ...actionCommon,
  fields: z
    .array(z.strictObject({ target: TargetSchema, value: z.union([z.string(), z.boolean(), z.array(z.string())]) }))
    .min(1),
  submit: TargetSchema.optional().describe('Activate this element after every field is set'),
});

export const TypeArgsSchema = z.strictObject({
  ...actionCommon,
  text: z.string(),
  target: TargetSchema.optional(),
  submit: z.boolean().optional(),
});

export const PressArgsSchema = z.strictObject({
  ...actionCommon,
  keys: z.string().min(1).describe('A key or chord, such as "Enter", "Escape" or "Control+A"'),
  target: TargetSchema.optional(),
});

export const HoverArgsSchema = z.strictObject({ ...actionCommon, target: TargetSchema });

export const ScrollArgsSchema = z.strictObject({
  ...actionCommon,
  target: TargetSchema.optional().describe('The container to scroll; default: the page'),
  to: z.union([z.enum(['top', 'bottom']), TargetSchema]).optional(),
  by: z.strictObject({ pages: z.number().optional(), px: z.number().optional() }).optional(),
});

export const WaitArgsSchema = z.strictObject({
  ...readCommon,
  observe: ObserveSchema.optional(),
  text: z.string().optional(),
  textGone: z.string().optional(),
  target: TargetSchema.optional(),
  state: z.enum(['visible', 'hidden', 'attached', 'detached', 'enabled']).optional(),
  url: z.string().optional(),
  ms: z.number().int().min(0).max(60_000).optional(),
});

export const NavigateArgsSchema = z.strictObject({
  ...actionCommon,
  url: z.string().optional(),
  action: z.enum(['back', 'forward', 'reload']).optional(),
});

export const TabsArgsSchema = z.strictObject({
  intent: readCommon.intent,
  action: z.enum(['list', 'open', 'select', 'close']),
  url: z.string().optional(),
  tabId: z.number().int().optional(),
});

export const HandleDialogArgsSchema = z.strictObject({
  ...actionCommon,
  accept: z.boolean(),
  promptText: z.string().optional(),
});

/**
 * `upload` (files capability): files into a file input, from local paths (`DOM.setFileInputFiles`) or as bytes
 * (base64), which the probe turns into `File` objects. Exactly one source. Without a target, the input of the pending
 * file chooser.
 */
export const UploadArgsSchema = z.strictObject({
  ...actionCommon,
  target: TargetSchema.optional().describe('The file input; leave out to fill the pending file chooser'),
  paths: z.array(z.string().min(1)).min(1).max(20).optional(),
  attachments: z
    .array(
      z.strictObject({
        name: z.string().min(1).max(255),
        mimeType: z.string().max(255),
        base64: z.string(),
      }),
    )
    .min(1)
    .max(20)
    .optional(),
});

export const AskUserArgsSchema = z.strictObject({
  tabId: readCommon.tabId,
  intent: readCommon.intent,
  message: z.string().min(1).max(2000),
  kind: z.enum(['takeover', 'input']),
  header: z.string().trim().min(1).max(60).optional(),
  options: z
    .array(
      z.strictObject({
        label: z.string().trim().min(1).max(80),
        description: z.string().trim().min(1).max(200).optional(),
      }),
    )
    .min(1)
    .max(6)
    .optional()
    .describe('Choices for kind "input".'),
  multiple: z.boolean().default(false),
  timeoutMs: z.number().int().min(1000).max(900_000).optional(),
});

/** The levels a console message can have; `exception` is an uncaught error. */
export const ConsoleLevelSchema = z.enum(['log', 'info', 'warning', 'error', 'debug', 'exception']);

/**
 * `console` (read-only): the tab's recent console messages and uncaught exceptions. The buffer is filled from the
 * moment the tab is attached; it is bounded, and it is dropped when the debugger detaches or the tab closes.
 */
export const ConsoleArgsSchema = z.strictObject({
  ...readCommon,
  levels: z.array(ConsoleLevelSchema).optional().describe('Only messages of these levels'),
  since: z.number().int().min(0).optional().describe('Epoch milliseconds; only messages at or after this time'),
  limit: z.number().int().min(1).max(200).optional().describe('Most recent messages to return (default 50)'),
});

/**
 * `network` (read-only): the tab's recent requests, or the text body of one response (view "body"). Sensitive
 * headers are masked; the address is shown as origin and path, without user information, query or fragment.
 */
export const NetworkArgsSchema = z.strictObject({
  ...readCommon,
  view: z.enum(['list', 'body']).optional().describe('"list" (default): recent requests; "body": one response body'),
  requestId: z.string().min(1).max(200).optional().describe('For view "body": the request whose body to read'),
  filter: z.string().max(500).optional().describe('Only requests whose address contains this text'),
  resourceType: z
    .string()
    .max(64)
    .optional()
    .describe('Only this resource type, such as XHR, Fetch, Document or Image'),
  status: z.number().int().min(100).max(599).optional().describe('Only responses with this status code'),
  since: z.number().int().min(0).optional().describe('Epoch milliseconds; only requests at or after this time'),
  limit: z.number().int().min(1).max(200).optional().describe('Most recent requests to return (default 50)'),
  maxChars: z
    .number()
    .int()
    .min(100)
    .max(200_000)
    .optional()
    .describe('For view "body": the most characters to return'),
});

/** `resource` (read-only): the page's resource tree, or the text content of one resource by its address. */
export const ResourceArgsSchema = z.strictObject({
  ...readCommon,
  action: z.enum(['tree', 'content']).optional().describe('"tree" (default) lists resources; "content" reads one'),
  url: z.string().min(1).max(4000).optional().describe('For action "content": the resource address'),
  maxChars: z.number().int().min(100).max(200_000).optional().describe('For action "content": the most characters'),
});

/**
 * `script` (capability "eval"): page JavaScript the agent writes, run through CDP on the target frame's session. The
 * host's write policy decides whether a card is shown: Auto mode (or a site set to Allow) runs it; Ask mode and a site
 * set to Ask ask first, with no "always allow". `isolated` (default) cannot see the page's own variables; `main` can,
 * and can change the page.
 */
export const ScriptArgsSchema = z.strictObject({
  tabId: readCommon.tabId,
  intent: readCommon.intent,
  // The agent loop adds `observe` to every mutation; a strict schema must accept it even when this tool ignores it.
  observe: ObserveSchema.optional(),
  code: z.string().min(1).max(50_000).describe('JavaScript, evaluated as the console evaluates it'),
  world: z
    .enum(['isolated', 'main'])
    .default('isolated')
    .describe('"isolated" (default) cannot see the page\'s own variables; "main" runs as the page\'s own script'),
  ref: ref
    .optional()
    .describe("Run in the frame of this ref from the latest observation; default: the tab's main frame"),
  timeoutMs: z
    .number()
    .int()
    .min(100)
    .max(30_000)
    .optional()
    .describe('How long the script may run before it is stopped (default 5000)'),
  maxChars: z
    .number()
    .int()
    .min(100)
    .max(200_000)
    .optional()
    .describe('The most characters of result to return (default 20000)'),
});

export type Target = z.infer<typeof TargetSchema>;
export type RefTarget = z.infer<typeof RefTargetSchema>;
export type SemanticTarget = z.infer<typeof SemanticTargetSchema>;
export type SelectorTarget = z.infer<typeof SelectorTargetSchema>;
export type PointTarget = z.infer<typeof PointTargetSchema>;
export type Expectation = z.infer<typeof ExpectationSchema>;
export type Observe = z.infer<typeof ObserveSchema>;
export type SnapshotArgs = z.infer<typeof SnapshotArgsSchema>;
export type FindArgs = z.infer<typeof FindArgsSchema>;
export type ReadArgs = z.infer<typeof ReadArgsSchema>;
export type ScreenshotArgs = z.infer<typeof ScreenshotArgsSchema>;
export type ClickArgs = z.infer<typeof ClickArgsSchema>;
export type SetArgs = z.infer<typeof SetArgsSchema>;
export type FillFormArgs = z.infer<typeof FillFormArgsSchema>;
export type TypeArgs = z.infer<typeof TypeArgsSchema>;
export type PressArgs = z.infer<typeof PressArgsSchema>;
export type HoverArgs = z.infer<typeof HoverArgsSchema>;
export type ScrollArgs = z.infer<typeof ScrollArgsSchema>;
export type WaitArgs = z.infer<typeof WaitArgsSchema>;
export type NavigateArgs = z.infer<typeof NavigateArgsSchema>;
export type TabsArgs = z.infer<typeof TabsArgsSchema>;
export type HandleDialogArgs = z.infer<typeof HandleDialogArgsSchema>;
export type UploadArgs = z.infer<typeof UploadArgsSchema>;
export type AskUserArgs = z.infer<typeof AskUserArgsSchema>;
export type ConsoleLevel = z.infer<typeof ConsoleLevelSchema>;
export type ConsoleArgs = z.infer<typeof ConsoleArgsSchema>;
export type NetworkArgs = z.infer<typeof NetworkArgsSchema>;
export type ResourceArgs = z.infer<typeof ResourceArgsSchema>;
export type ScriptArgs = z.infer<typeof ScriptArgsSchema>;

export function isRefTarget(target: Target): target is RefTarget {
  return 'ref' in target;
}

export function isSemanticTarget(target: Target): target is SemanticTarget {
  return 'role' in target;
}

export function isSelectorTarget(target: Target): target is SelectorTarget {
  return 'selector' in target;
}

export function isPointTarget(target: Target): target is PointTarget {
  return 'x' in target;
}
