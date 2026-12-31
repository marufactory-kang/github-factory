import { expect, test } from 'vitest';
import { evaluate } from '../shared/expr.ts';

const ctx = { values: { release: 'true', latest: 'false', target: 'PROD' }, booleans: ['release', 'latest'], ref: 'main', isTag: false };
test.each([
  ['', true], ['${{ inputs.release }}', true], ['inputs.latest', false], ['!inputs.latest', true],
  ["inputs.target == 'prod'", true], ["inputs.target != 'PROD'", false],
  ['inputs.release == true', true], ["inputs.release == 'true'", false], ["github.event.inputs.release == 'true'", true],
  ["inputs.latest || (inputs.release && inputs.target == 'DEV')", false],
  ["github.ref == 'refs/heads/main' && always()", true], ["startsWith(github.ref_name, 'ma')", true], ["inputs['target'] == 'PROD'", true],
  ["steps.x.outputs.y == '1'", null], ["inputs.latest && steps.x.outputs.y == '1'", false], ["inputs.release || needs.a.result == 'success'", true],
  ['failure()', false], ['${{ inputs.release }} == true', true], ['${{ inputs.release }} && ${{ inputs.latest }}', false], ['inputs.release &&', null], ['fromJSON(inputs.target)', null],
])('%s is %s', (source, want) => expect(evaluate(source, ctx)).toBe(want));
