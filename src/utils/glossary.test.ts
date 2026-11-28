import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY, GLOSSARY_TERMS, type GlossaryTerm } from './glossary.ts';

test('all ten terms exist with definition and limitation', () => {
  const expected: GlossaryTerm[] = [
    'nav', 'units', 'invested-value', 'current-value', 'maturity',
    'tax-tag', 'risk-score', 'nominal-value', 'real-value', 'assumed-return',
  ];
  assert.deepEqual([...GLOSSARY_TERMS].sort(), [...expected].sort());
  for (const term of expected) {
    const entry = GLOSSARY[term];
    assert.ok(entry.definition.length >= 20, `${term} needs a real definition`);
    assert.ok(entry.limitation.length >= 20, `${term} needs a real limitation`);
  }
});

test('risk-score denies suitability', () => {
  assert.match(GLOSSARY['risk-score'].limitation, /not.*suitability/i);
});

test('assumed-return denies guarantees', () => {
  assert.match(GLOSSARY['assumed-return'].limitation, /not.*guarantee|no guarantee|does not guarantee/i);
});

test('tax-tag names financial-year and regime assumptions, distinguishes balances from contributions', () => {
  assert.match(GLOSSARY['tax-tag'].limitation, /financial year/i);
  assert.match(GLOSSARY['tax-tag'].limitation, /regime/i);
  assert.match(GLOSSARY['tax-tag'].limitation, /contribution|balance/i);
});

test('nav explains publication delay honestly', () => {
  assert.match(GLOSSARY['nav'].definition, /published/i);
  assert.match(GLOSSARY['nav'].limitation, /delay|previous|not.*intraday|not.*real.?time/i);
});

test('real-value references inflation', () => {
  assert.match(GLOSSARY['real-value'].definition, /inflation/i);
});
