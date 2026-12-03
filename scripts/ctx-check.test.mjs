import test from 'node:test';
import assert from 'node:assert';
import { check } from './ctx-check.mjs';

const L = (o) => JSON.stringify(o);
const usage = (tokens, agentId) => L({ type: 'session.usage_record', agentId, data: { usage: { inputTokens: tokens } } });
const run = (agentId) => L({ type: 'tool.execution_start', agentId, data: { toolName: 'bash', arguments: { command: 'node scripts/ctx-check.mjs' } } });

test('a subagent sees its own context, the main chat sees its own', () => {
  const log = [usage(90000), usage(30000, 'sub-1'), usage(120000, 'sub-2'), run('sub-1')].join('\n');
  assert.deepStrictEqual(check(log), { tokens: 30000, who: 'subagent' });
  assert.deepStrictEqual(check([log, usage(95000), run()].join('\n')), { tokens: 95000, who: 'main chat' });
});

test('no usage yet gives null', () => {
  assert.strictEqual(check(run()), null);
});
