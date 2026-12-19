import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  scoreLabel,
  mainRisk,
  toHectares,
  fromHectares,
} from '@/lib/plain-language';
import { GLOSSARY } from '@/lib/glossary';
import { translateMessage } from '@/lib/i18n';

describe('scoreLabel', () => {
  it('turns 0–100 scores into words', () => {
    assert.equal(scoreLabel(92).label, 'Excellent fit');
    assert.equal(scoreLabel(80).label, 'Excellent fit');
    assert.equal(scoreLabel(79).label, 'Good fit');
    assert.equal(scoreLabel(65).label, 'Good fit');
    assert.equal(scoreLabel(64).label, 'Fair fit');
    assert.equal(scoreLabel(50).label, 'Fair fit');
    assert.equal(scoreLabel(49).label, 'Poor fit');
    assert.equal(scoreLabel(Number.NaN).label, 'Not rated');
  });

  it('pairs each label with a tone for the badge colour', () => {
    assert.equal(scoreLabel(85).tone, 'success');
    assert.equal(scoreLabel(55).tone, 'warning');
    assert.equal(scoreLabel(10).tone, 'destructive');
  });
});

describe('mainRisk', () => {
  it('picks the largest risk and gives one action', () => {
    const risk = mainRisk({ heatRisk: 20, droughtRisk: 43, floodRisk: 59 });
    assert.equal(risk.kind, 'flood');
    assert.equal(risk.level, 'medium');
    assert.match(risk.action, /drainage/);
  });

  it('marks 60 and above as high risk', () => {
    assert.equal(mainRisk({ heatRisk: 72, droughtRisk: 10, floodRisk: 5 }).level, 'high');
  });

  it('reports no big risk below the threshold', () => {
    const risk = mainRisk({ heatRisk: 10, droughtRisk: 34, floodRisk: 0 });
    assert.equal(risk.kind, 'none');
    assert.equal(risk.levelLabel, 'Low risk');
  });
});

describe('land area units', () => {
  it('converts bigha, acre and hectare', () => {
    assert.ok(Math.abs(toHectares(1, 'acre') - 0.404686) < 1e-6);
    assert.ok(Math.abs(toHectares(7.475, 'bigha') - 1) < 0.001, '7.475 bigha is about 1 ha');
    assert.ok(Math.abs(fromHectares(toHectares(3, 'bigha'), 'bigha') - 3) < 1e-9);
  });
});

// Every visible string in the beginner flow must have a Bengali translation.
const BEGINNER_FILES = [
  'src/components/field-shift/SinglePageDashboard.tsx',
  'src/components/field-shift/PlanSummary.tsx',
  'src/components/field-shift/StepIndicator.tsx',
  'src/components/field-shift/FieldSetupCard.tsx',
  'src/components/field-shift/HeaderMenu.tsx',
  'src/components/field-shift/FarmerProfileForm.tsx',
  'src/components/field-shift/PolygonMap.tsx',
  'src/components/field-shift/LocationSearch.tsx',
  'src/components/AnalysisSession.tsx',
  'src/components/ui/term.tsx',
];

function literalMessages(file) {
  const src = readFileSync(join(process.cwd(), file), 'utf8');
  const re = /\bt\(\s*(["'])((?:(?!\1)[^\\\n]|\\.)+)\1/g;
  return [...src.matchAll(re)].map((m) => m[2]).filter((msg) => /[a-z]{2}/i.test(msg));
}

const SAMPLE_VALUES = { n: 1, crop: 'x', place: 'x', area: 'x', bigha: 1, ha: 1, year: 1 };
const hasBengali = (msg) =>
  translateMessage('bn-BD', msg, SAMPLE_VALUES) !== translateMessage('en', msg, SAMPLE_VALUES);

describe('Bengali coverage of the beginner flow', () => {
  for (const file of BEGINNER_FILES) {
    it(`translates every t("…") string in ${file.split('/').pop()}`, () => {
      const missing = literalMessages(file).filter((msg) => !hasBengali(msg));
      assert.deepEqual(missing, []);
    });
  }

  it('translates glossary entries and risk advice', () => {
    const risks = [
      mainRisk({ heatRisk: 90, droughtRisk: 0, floodRisk: 0 }),
      mainRisk({ heatRisk: 0, droughtRisk: 90, floodRisk: 0 }),
      mainRisk({ heatRisk: 0, droughtRisk: 0, floodRisk: 90 }),
      mainRisk({ heatRisk: 0, droughtRisk: 0, floodRisk: 0 }),
    ];
    const messages = [
      ...Object.values(GLOSSARY),
      ...risks.flatMap((r) => [r.headline, r.action, r.levelLabel]),
      ...[95, 70, 55, 20].map((s) => scoreLabel(s).label),
    ];
    assert.deepEqual(messages.filter((msg) => !hasBengali(msg)), []);
  });
});
