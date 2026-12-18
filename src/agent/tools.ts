// The agent's tools: the layer's catalogue as it is, plus the agent's own. One list for every model; `screenshot` is
// offered to vision models only, and devtools and uploads from a path are not in the list at all. Page script is
// offered; its card follows the run's mode and the site's rule.
import { argsJsonSchema, isReadOnly, TOOL_SPECS } from '@src/browser-control';
import type { ToolDefinition } from '@src/llm';
import { READ_ATTACHMENT_TOOL } from './attachments';
import { SAVE_FILE_TOOL } from './save-file';
import { SKILLS_TOOL } from './skills';

export type ToolKind = 'read' | 'wait' | 'mutate' | 'control' | 'state';

export interface AgentTool extends ToolDefinition {
  name: string;
  /** Where it comes from: the layer runs it, or the agent itself. */
  source: 'layer' | 'agent';
  /** The group the tool belongs to. */
  group: 'reading' | 'acting' | 'files' | 'working';
  /** `snapshot` and `done`: a run always has them, even with `disabled`. */
  required?: boolean;
}

/** Tools of the layer the agent never gets: arbitrary CDP (`devtools`). */
const NOT_OFFERED = new Set(['devtools']);

const GROUPS: Record<string, AgentTool['group']> = {
  snapshot: 'reading',
  find: 'reading',
  read: 'reading',
  screenshot: 'reading',
  console: 'reading',
  network: 'reading',
  resource: 'reading',
  wait: 'reading',
  click: 'acting',
  set: 'acting',
  type: 'acting',
  press: 'acting',
  navigate: 'acting',
  script: 'acting',
  handle_dialog: 'acting',
  fill_form: 'acting',
  hover: 'acting',
  scroll: 'acting',
  tabs: 'acting',
  ask_user: 'working',
  upload: 'files',
};

/** Parameters the wrapper sets or the session decides, removed from what the model sees. */
const HIDDEN: Record<string, string[]> = {
  '*': ['observe'],
  snapshot: ['scope'],
  ask_user: ['timeoutMs'],
  // The agent names attached files by id; the wrapper turns them into bytes.
  upload: ['paths', 'attachments'],
  // Fixed by the layer's defaults (5 s, 20,000 characters); the tool description states them.
  script: ['timeoutMs', 'maxChars'],
};

/** What the model gives `upload` in place of paths or bytes: the ids of files the user attached. */
const ATTACHMENT_IDS = {
  type: 'array',
  items: { type: 'string' },
  minItems: 1,
  maxItems: 20,
  description: 'Ids of files the user attached to this conversation, as the note about the attached files lists them',
};

function withAttachmentIds(schema: unknown): unknown {
  const s = schema as { properties?: Record<string, unknown>; required?: string[] };
  return {
    ...s,
    properties: { ...s.properties, attachmentIds: ATTACHMENT_IDS },
    required: [...(s.required ?? []), 'attachmentIds'],
  };
}

function schemaWithout(schema: unknown, hidden: string[]): unknown {
  const s = { ...(schema as Record<string, unknown>) };
  delete s.$schema;
  if (s.properties && typeof s.properties === 'object') {
    const props = { ...(s.properties as Record<string, unknown>) };
    for (const h of hidden) delete props[h];
    s.properties = props;
    if (Array.isArray(s.required)) s.required = (s.required as string[]).filter(r => !hidden.includes(r));
  }
  return s;
}

export const DONE_TOOL: AgentTool = {
  name: 'done',
  source: 'agent',
  group: 'working',
  required: true,
  description:
    'Finish the task and report to the user. outcome "success" only when you have seen the result of every action you took; otherwise "partial" or "failed". The summary is your final answer to the user.',
  parameters: {
    type: 'object',
    properties: {
      outcome: { type: 'string', enum: ['success', 'partial', 'failed'] },
      summary: { type: 'string', description: 'The answer for the user, in Markdown' },
    },
    required: ['outcome', 'summary'],
    additionalProperties: false,
  },
};

/** Every tool the agent can have, before switches and capabilities. */
export function allTools(agentTools: AgentTool[] = []): AgentTool[] {
  const layer = TOOL_SPECS.filter(spec => spec.available && !NOT_OFFERED.has(spec.name) && GROUPS[spec.name]).map(
    spec =>
      ({
        name: spec.name,
        source: 'layer',
        group: GROUPS[spec.name],
        required: spec.name === 'snapshot',
        description:
          spec.name === 'snapshot'
            ? 'Observe the tab with roles, names, states, values and actionable refs. Use window "page" for the whole page, "viewport" for the visible area. Use read or find for specific elements.'
            : spec.description,
        parameters: ((p: unknown) => (spec.name === 'upload' ? withAttachmentIds(p) : p))(
          schemaWithout(argsJsonSchema(spec), [...HIDDEN['*'], ...(HIDDEN[spec.name] ?? [])]),
        ),
      }) satisfies AgentTool,
  );
  const owned = [DONE_TOOL, READ_ATTACHMENT_TOOL, SAVE_FILE_TOOL, SKILLS_TOOL, ...agentTools].map(tool => {
    const schema = tool.parameters as { properties?: Record<string, unknown> };
    return {
      ...tool,
      parameters: {
        ...schema,
        properties: {
          intent: { type: 'string', maxLength: 500 },
          ...schema.properties,
        },
      },
    };
  });
  return [...layer, ...owned];
}

/**
 * Drops a target form from the JSON schema of a tool's arguments, wherever the target union is inlined or behind a
 * `$ref`: a point (the `{x,y}` branch) for a model without vision, or a selector when the session lacks the capability.
 * The model then never sees, and the schema never accepts, a form the run cannot use. The run's tool list is fixed
 * before it starts, so its prompt prefix stays cached.
 */
function withoutTargetForms(schema: unknown, keep: { point: boolean; selector: boolean }): unknown {
  if (Array.isArray(schema)) return schema.map(item => withoutTargetForms(item, keep));
  if (!schema || typeof schema !== 'object') return schema;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema as Record<string, unknown>)) {
    if ((key === 'anyOf' || key === 'oneOf') && Array.isArray(value)) {
      out[key] = value
        .filter(branch => {
          const props = (branch as { properties?: Record<string, unknown> })?.properties;
          if (!props) return true;
          if ('x' in props && 'y' in props) return keep.point;
          if ('selector' in props) return keep.selector;
          return true;
        })
        .map(branch => withoutTargetForms(branch, keep));
    } else {
      out[key] = withoutTargetForms(value, keep);
    }
  }
  return out;
}

/**
 * The tools a run gets: every tool the model can use. The run keeps this list from start to end, so its prompt prefix
 * stays cached; it is checked again at dispatch. `disabled` is for the unit tests and scenario sets, which test that
 * check and keep requests small; the product never passes it.
 */
export function toolsForRun(options: {
  disabled?: readonly string[];
  vision: boolean;
  /** Whether the session has the "selector" capability; agent sessions always do. */
  selector?: boolean;
  agentTools?: AgentTool[];
}): AgentTool[] {
  const keep = { point: options.vision, selector: options.selector ?? true };
  return allTools(options.agentTools)
    .filter(t => (t.required || !options.disabled?.includes(t.name)) && (t.name !== 'screenshot' || options.vision))
    .map(t => ({ ...t, parameters: withoutTargetForms(t.parameters, keep) as AgentTool['parameters'] }));
}

/** The kind of a call, for the execution policy. `tabs select` is ordered as a mutation. */
export function kindOf(tool: string, args: Record<string, unknown>): ToolKind {
  if (tool === 'done' || tool === 'ask_user') return 'control';
  if (tool === 'wait') return 'wait';
  if (tool === 'save_file') return 'state';
  if (tool === 'read_attachment') return 'read';
  // Loading a skill returns guidance, not a page change. Saving one asks the user and writes the store, so it is a
  // state change: it never runs beside other reads.
  if (tool === 'skills') return args.action === 'save' || args.action === 'update' ? 'state' : 'read';
  if (tool === 'tabs') return args.action === 'list' ? 'read' : 'mutate';
  const spec = TOOL_SPECS.find(s => s.name === tool);
  if (!spec) return 'mutate';
  return isReadOnly(spec, args) ? 'read' : 'mutate';
}

/** Page actions that create verification debt. */
export const PAGE_ACTIONS = new Set([
  'click',
  'set',
  'fill_form',
  'type',
  'press',
  'hover',
  'scroll',
  'navigate',
  'handle_dialog',
  'upload',
  'script',
]);
