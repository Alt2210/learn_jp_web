import { expect, it } from 'vitest';
import type { JlptLevel } from '@learnjp/shared';
import { rankedQuestions, rankedSkillForQuestion } from '../apps/api/src/ranked/question-bank';

it.each<JlptLevel>(['N5', 'N4', 'N3', 'N2', 'N1'])(
  'builds a varied 60-question deck for %s',
  (level) => {
    const deck = rankedQuestions(level);
    expect(deck).toHaveLength(60);
    const skills = deck.map(({ question }) => rankedSkillForQuestion(level, question));
    expect(skills.filter((skill) => skill === 'vocabulary')).toHaveLength(38);
    expect(skills.filter((skill) => skill === 'kanji')).toHaveLength(6);
    expect(skills.filter((skill) => skill === 'grammar')).toHaveLength(12);
    expect(skills.filter((skill) => skill === 'reading')).toHaveLength(2);
    expect(skills.filter((skill) => skill === 'listening')).toHaveLength(2);
    const rapid = deck.filter(({ question }) => question.kind === 'meaning');
    expect(rapid).toHaveLength(48);
    expect(new Set(rapid.map(({ question }) => question.prompt)).size).toBe(rapid.length);
    expect(deck.slice(0, 3).map(({ question }) => question.kind)).toEqual([
      'meaning',
      'reading-kana',
      'meaning',
    ]);
    expect(
      deck
        .slice(0, 56)
        .every(({ question }) => question.kind !== 'reading' && question.kind !== 'listening'),
    ).toBe(true);
    expect(deck.slice(56).map(({ question }) => question.kind)).toEqual([
      'reading',
      'reading',
      'listening',
      'listening',
    ]);
    for (const { question, points, answer } of deck) {
      if ('options' in question) {
        expect(new Set(question.options).size).toBe(4);
        expect(question.options[answer as number]).toBeDefined();
        expect(points).toBe(
          question.kind === 'reading' ? 50 : question.kind === 'listening' ? 20 : 10,
        );
      }
    }
  },
);
