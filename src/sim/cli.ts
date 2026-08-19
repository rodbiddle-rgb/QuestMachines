#!/usr/bin/env node
/// <reference types="node" />
import { gp } from '../shared/gp.ts';
import { SeededRng } from '../engine/rng.ts';
import { getQuestDefinition } from '../quests/registry.ts';
import { playPaidSpin } from './play.ts';
import { accumulate, emptyTotals, formatReport } from './report.ts';

function arg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  if (found) {
    return found.slice(prefix.length);
  }
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0) {
    return process.argv[idx + 1] ?? fallback;
  }
  return fallback;
}

const questId = arg('quest', 'orc-attack');
const spins = Number(arg('spins', '50000'));
const seed = Number(arg('seed', '1'));
const gpPerLine = gp(Number(arg('gp-per-line', '1')));
const singleBlock = arg('payline-block', 'all');
const choice = arg('quest-choice', '15');

const definition = getQuestDefinition(questId);
const blocks =
  singleBlock === 'all' ? definition.config.paylineBlocks : [Number(singleBlock)];

for (const block of blocks) {
  const rng = new SeededRng(seed + block);
  const totals = emptyTotals();
  for (let i = 0; i < spins; i += 1) {
    const record = playPaidSpin(
      definition,
      { paylineBlock: block, gpPerLine },
      rng,
      choice,
    );
    accumulate(totals, record);
  }
  console.log(formatReport(`${definition.config.metadata.name} — ${block} lines × ${gpPerLine} GP`, totals));
  console.log('');
}
