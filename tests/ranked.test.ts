import { expect, it } from 'vitest';
import type { JlptLevel } from '@learnjp/shared';
import { rankedQuestions } from '../apps/api/src/ranked/question-bank';

it.each<JlptLevel>(['N5', 'N4', 'N3', 'N2', 'N1'])(
  'builds a varied 60-question deck for %s',
  (level) => {
    const deck = rankedQuestions(level);
    expect(deck).toHaveLength(60);
    const rapid = deck.filter(({ question }) => question.kind === 'meaning');
    expect(rapid).toHaveLength(48);
    expect(new Set(rapid.map(({ question }) => question.prompt)).size).toBe(rapid.length);
    expect(deck[5].question.kind).toBe('reading');
    expect(deck[11].question.kind).toBe('listening');
    for (const { question, points, answer } of deck) {
      if ('options' in question) {
        expect(new Set(question.options).size).toBe(4);
        expect(question.options[answer as number]).toBeDefined();
        expect(points).toBe(question.kind === 'meaning' ? 1 : 2);
      }
    }
  },
);
