import { expect, test } from 'vitest';
import { blankValues, isEmptyPlan, isLinkOnly, planOf, targetOf } from '../shared/order.ts';
import { ciProgress, deployProgress, parseWorkflow, stationOf, stationsOf } from '../server/workflow.ts';

const SOURCE = `name: Ship it
on:
  workflow_dispatch:
    inputs:
      where: { type: choice, options: [DEV, PROD], description: Server }
      release: { type: boolean, default: true }
      latest: { type: boolean }
      memo: { required: true }
jobs:
  go:
    if: github.ref_type == 'branch'
    steps:
      - uses: actions/checkout@v5
      - run: npm ci && npm run build
        if: inputs.release
      - name: Deploy release version
        if: \${{ inputs.release }}
        run: ./x.sh
      - name: Deploy latest version
        if: inputs.latest
        run: ./y.sh
`;
const wf = parseWorkflow(SOURCE, '.github/workflows/ship.yml')!, form = { id: 1, name: wf.name, inputs: wf.inputs, stations: stationsOf(wf) };

test('reads the inputs', () => {
  expect(wf).toMatchObject({ dispatch: true, deploy: true, ci: false });
  expect(wf.inputs.map((i) => [i.key, i.label, i.type, i.def, i.required])).toEqual([['where', 'Server', 'choice', 'DEV', false], ['release', 'release', 'boolean', 'true', false], ['latest', 'latest', 'boolean', 'false', false], ['memo', 'memo', 'text', '', true]]);
});
test('plans the stations from the conditions', () => {
  const v = blankValues(form), at = { ref: 'main', tags: ['v1'] };
  expect(targetOf(form, v)).toBe('DEV');
  expect(planOf(form, v, at)).toEqual([true, true, null, true, false]);
  expect(isEmptyPlan(planOf(form, { ...v, release: 'false' }, at))).toBe(true);
  expect(isLinkOnly(planOf(form, { ...v, release: 'false', latest: 'true' }, at))).toBe(true);
  expect(isEmptyPlan(planOf(form, v, { ref: 'v1', tags: ['v1'] }))).toBe(true);
});
test('knows the station of a step', () => {
  expect(['Run actions/checkout@v5', 'npm install foo@latest', 'Upload artifact', 'Deploy release version', 'Update latest symlink', 'Say hello'].map(stationOf)).toEqual([0, 1, 2, 3, 4, null]);
});
const step = (name: string, status: string, conclusion: string | null = null) => ({ name, status, conclusion });
test('follows a run', () => {
  expect(deployProgress(wf, [])).toEqual(['wait', 'wait', 'none', 'wait', 'wait']);
  expect(deployProgress(wf, [step('Set up job', 'completed', 'success'), step('Run actions/checkout@v5', 'completed', 'success'), step('Run npm ci && npm run build', 'in_progress'), step('Deploy release version', 'queued'), step('Deploy latest version', 'queued')])).toEqual(['ok', 'run', 'none', 'wait', 'wait']);
  expect(deployProgress(wf, [step('Run actions/checkout@v5', 'completed', 'success'), step('Deploy release version', 'completed', 'failure'), step('Deploy latest version', 'completed', 'skipped')])).toEqual(['ok', 'none', 'none', 'bad', 'skip']);
  expect(ciProgress([step('Run actions/checkout@v5', 'completed', 'success'), step('Run actions/setup-node@v5', 'completed', 'success'), step('Run npm ci', 'in_progress'), step('Run npm test', 'queued')])).toEqual(['ok', 'ok', 'run', 'wait']);
});
test('a file that is not a workflow does no harm', () => { expect(parseWorkflow('a: [', 'x.yml')).toBeNull(); expect(parseWorkflow('', 'x.yml')).toMatchObject({ dispatch: false, inputs: [] }); });
