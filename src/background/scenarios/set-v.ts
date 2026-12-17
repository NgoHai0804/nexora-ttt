// Fixture set V: the page-script tool. Real CDP on v-page-script.html: both worlds, the card (shown when the write
// policy asks, with no "always allow"), the receipt, the result boundary, masked secrets, declined runs, the time
// limit, a cut result and a script that throws. The session's confirmation policy is "never", so a card that is shown
// proves the write policy decided it and not the session's own confirmation policy.
import type {
  ConfirmRequest,
  FindMatch,
  Result,
  ScriptData,
  Session,
  SessionConfig,
  WriteDecision,
} from '@src/browser-control';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { evaluate } from '../checks/helpers';
import { layer } from '../layer';
import { setResponder } from '../prompts';
import type { OpenPrompt } from '../prompts';
import { defineScenario, outcome } from './registry';
import type { ScenarioContext } from './registry';

const PAGE = `${FIXTURE_ORIGIN}/v-page-script.html`;
const opened: Session[] = [];

async function scriptSession(ctx: ScenarioContext, config: SessionConfig = {}, page = PAGE) {
  const { controller } = await layer();
  const session = controller.createSession({
    capabilities: ['eval'],
    // A product session: page script is allowed; the write policy decides the card. It asks here, so a card is shown.
    handover: true,
    // The session's own confirmation policy never decides a script; only the write policy does.
    confirm: 'never',
    decideWrite: (): WriteDecision => ({ decision: 'ask', canRemember: false }),
    ...config,
  });
  opened.push(session);
  const tabId = await ctx.open(page);
  session.shareTab(tabId);
  const call = (code: string, extra: Record<string, unknown> = {}, signal?: AbortSignal) =>
    session.call('script', { tabId, code, ...extra }, { signal });
  return { session, tabId, call };
}

function capture(answer: 'approve' | 'decline') {
  const seen: ConfirmRequest[] = [];
  const previous = setResponder((prompt: OpenPrompt, reply) => {
    if (prompt.kind === 'confirm') {
      seen.push(prompt.request);
      void reply(answer);
    } else void reply({ outcome: 'continue' });
  });
  return { seen, restore: () => setResponder(previous) };
}

function scenario(
  id: string,
  title: string,
  covers: string,
  run: (ctx: ScenarioContext) => Promise<ReturnType<typeof outcome>>,
) {
  defineScenario({
    id,
    set: 'V',
    title,
    covers,
    async run(ctx) {
      try {
        return await run(ctx);
      } finally {
        const { controller } = await layer();
        for (const s of opened.splice(0)) await controller.closeSession(s);
      }
    },
  });
}

scenario(
  'V-1-worlds-card-receipt',
  'Main and isolated worlds, the card, the receipt and a masked result',
  'script: main sees page state, isolated does not; the card names code, world and frame and offers no remember; the receipt names script and the world; the result sits inside the boundary and masks a known secret',
  async ctx => {
    const v = await scriptSession(ctx);
    const gate = capture('approve');
    try {
      const mainCode = 'window.pageState';
      // The agent loop adds `observe` to every mutation; the schema and handler accept it.
      const main = await v.call(mainCode, { world: 'main', observe: 'diff' });
      const isolated = await v.call('typeof window.pageState', { world: 'isolated' });
      const dom = await v.call("document.getElementById('state').textContent", { world: 'isolated' });
      const mutate = await v.call("window.setMarker('done'); document.getElementById('state').textContent", {
        world: 'main',
      });
      const shown = await evaluate<string>(v.tabId, undefined, "document.getElementById('state').textContent");
      ctx.session.controller.tabState(v.tabId).secrets.add('TOPSECRET-123');
      const masked = await v.call("'TOPSECRET-123'", { world: 'isolated' });
      const request = gate.seen[0];
      const data = main.data as ScriptData;
      const pass =
        main.ok &&
        data.world === 'main' &&
        JSON.stringify(data.value) === '{"greeting":"hello","rows":[1,2,3]}' &&
        main.text.includes('<<<page-content') &&
        main.receipt?.mechanism === 'script' &&
        main.receipt?.sensitive === 'script' &&
        main.receipt?.confirmedByUser === true &&
        isolated.ok &&
        (isolated.data as ScriptData).value === 'undefined' &&
        (dom.data as ScriptData).value === 'ready' &&
        (mutate.data as ScriptData).value === 'done' &&
        shown === 'done' &&
        gate.seen.length === 5 &&
        request.category === 'script' &&
        request.canRemember === false &&
        request.script?.code === mainCode &&
        request.script?.world === 'main' &&
        request.target.includes('main frame') &&
        masked.ok &&
        !masked.text.includes('TOPSECRET-123') &&
        masked.text.includes('••••••');
      return outcome(
        'main sees the page variable and changes the page; isolated sees neither; every run has a script card with no remember; the receipt and boundary hold; the secret is masked',
        `main=${JSON.stringify(data.value)} iso=${(isolated.data as ScriptData).value} dom=${(dom.data as ScriptData).value} mutate=${(mutate.data as ScriptData).value} shown=${shown} cards=${gate.seen.length} request=${request.category}/${request.script?.world}/remember=${request.canRemember} masked=${!masked.text.includes('TOPSECRET-123')}`,
        pass,
      );
    } finally {
      gate.restore();
    }
  },
);

scenario(
  'V-2-decline-limits-errors',
  'A declined card, the time limit, a cut result, an exception and Stop',
  'script: declined runs nothing; an endless script is stopped at its limit; a large result is cut and says so; a thrown error is a result; Stop ends the call and detaches',
  async ctx => {
    const v = await scriptSession(ctx);

    const decline = capture('decline');
    let declined: Result;
    try {
      declined = await v.call("window.setMarker('declined')");
    } finally {
      decline.restore();
    }
    const unchanged = await evaluate<string>(v.tabId, undefined, "document.getElementById('state').textContent");

    const gate = capture('approve');
    try {
      const endless = await v.call('while (true) {}', { timeoutMs: 300 });
      const alive = await evaluate<number>(v.tabId, undefined, '1 + 1');
      const large = await v.call("'x'.repeat(5000)", { maxChars: 100 });
      const nested = await v.call("({ note: 'x'.repeat(5000) })");
      const thrown = await v.call("throw new Error('boom')");
      const huge = await v.call("throw new Error('x'.repeat(5000))", { maxChars: 200 });
      const controller = new AbortController();
      const stopped = v.call('while (true) {}', { timeoutMs: 2_000 }, controller.signal);
      setTimeout(() => controller.abort(), 200);
      const stoppedResult = await stopped;
      // Stop detaches the layer: the next call reattaches. The page may finish the loop at its own 2 s deadline.
      await ctx.session.controller.attach(v.tabId);
      const afterStop = await evaluate<string>(v.tabId, undefined, "document.getElementById('state').textContent");
      const timed = endless.data as ScriptData | undefined;
      const cut = large.data as ScriptData | undefined;
      const nestedData = nested.data as ScriptData | undefined;
      const failure = thrown.data as ScriptData | undefined;
      const hugeData = huge.data as ScriptData | undefined;
      const pass =
        declined.ok === false &&
        declined.error?.code === 'USER_DECLINED' &&
        unchanged === 'ready' &&
        ended(endless, 'timedOut') &&
        timed?.timedOut === true &&
        timed.completed === false &&
        alive === 2 &&
        cut?.truncated === true &&
        (cut.text?.length ?? 0) <= 100 &&
        nested.ok &&
        nestedData?.truncated === true &&
        nestedData.omitted?.includes('string') === true &&
        thrown.ok &&
        failure?.completed === false &&
        failure.exception?.text.includes('boom') === true &&
        huge.ok &&
        (hugeData?.exception?.text.length ?? 0) <= 200 &&
        huge.text.includes('exception was cut') &&
        stoppedResult.ok === false &&
        stoppedResult.error?.code === 'CANCELLED' &&
        stoppedResult.error?.delivered === true &&
        afterStop === 'ready';
      return outcome(
        'the declined run does nothing; the endless one is stopped at 300 ms and the page still works; the large result is cut to 100 characters; a thrown error is a result; Stop ends the call with CANCELLED and the next call reattaches',
        `decline=${declined.error?.code}/${unchanged} timeout=${endless.ok ? `${timed?.timedOut}/${timed?.ms}ms` : `${endless.error?.code}: ${endless.error?.message}`} alive=${alive} cut=${cut?.truncated}/${cut?.text?.length} nested=${nestedData?.truncated}/${nestedData?.omitted?.join('+')} throw=${failure?.exception?.text} huge=${hugeData?.exception?.text.length}/${huge.text.includes('exception was cut')} stop=${stoppedResult.error?.code}/${stoppedResult.error?.delivered} after=${afterStop}`,
        pass,
      );
    } finally {
      gate.restore();
    }
  },
);

scenario(
  'V-3-main-world-in-frame',
  'Main and isolated worlds in a same-process iframe, chosen by a ref',
  'script: a ref from the latest observation selects its frame; main sees the child window and isolated does not; the card and result name the frame without its query',
  async ctx => {
    const v = await scriptSession(ctx, {}, `${FIXTURE_ORIGIN}/v-frame-parent.html`);
    const gate = capture('approve');
    try {
      await v.session.call('snapshot', { tabId: v.tabId });
      const found = await v.session.call('find', { tabId: v.tabId, role: 'button', name: 'Child button' });
      const ref = (found.data as FindMatch[] | undefined)?.[0]?.ref;
      if (!ref) return outcome('a ref in the child frame', 'find returned no ref', false);
      const main = await v.call('window.childValue', { world: 'main', ref });
      const isolated = await v.call('typeof window.childValue', { world: 'isolated', ref });
      const mainData = main.data as ScriptData;
      const request = gate.seen[0];
      return outcome(
        'main sees the child window and isolated does not; the card and result name the child frame',
        `main=${JSON.stringify(mainData.value)} iso=${JSON.stringify((isolated.data as ScriptData).value)} frame=${mainData.frameUrl} cards=${gate.seen.length} target=${request?.target}`,
        main.ok &&
          mainData.value === 'child-value' &&
          isolated.ok &&
          (isolated.data as ScriptData).value === 'undefined' &&
          mainData.frameUrl === '/v-frame-child.html' &&
          gate.seen.length === 2 &&
          request?.script?.world === 'main' &&
          request?.target.includes('/v-frame-child.html') === true,
      );
    } finally {
      gate.restore();
    }
  },
);

scenario(
  'V-4-auto-runs-without-card',
  'Under Auto a script runs without a card',
  'script: with a write policy of Auto, a run needs no card and the receipt says it was allowed by Auto',
  async ctx => {
    const v = await scriptSession(ctx, {
      decideWrite: (): WriteDecision => ({ decision: 'run', by: 'auto', canRemember: false }),
    });
    const gate = capture('approve');
    try {
      const run = await v.call("document.getElementById('state').textContent");
      return outcome(
        'a script under Auto runs with no card; the receipt says allowedBy auto and confirmedByUser false',
        `ok=${run.ok} cards=${gate.seen.length} allowedBy=${run.receipt?.allowedBy} confirmed=${run.receipt?.confirmedByUser}`,
        run.ok &&
          (run.data as ScriptData).value === 'ready' &&
          gate.seen.length === 0 &&
          run.receipt?.allowedBy === 'auto' &&
          run.receipt.confirmedByUser === false,
      );
    } finally {
      gate.restore();
    }
  },
);

function ended(result: Result, field: keyof ScriptData): boolean {
  return result.ok && (result.data as ScriptData)[field] === true;
}
