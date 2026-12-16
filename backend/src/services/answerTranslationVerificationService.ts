import { AnswerLanguage } from '../config/languages';

export interface TranslationCheck {
  passed: boolean;
  wordCount: number;
  minWords: number;
  maxWords: number;
  sourceHeadingCount: number;
  translatedHeadingCount: number;
  missingProtectedItems: string[];
  missingConclusion: boolean;
  issues: string[];
}

const WORD_RANGES: Record<number, { min: number; max: number }> = {
  5: { min: 315, max: 550 },
  15: { min: 810, max: 1350 },
  20: { min: 1440, max: 2400 },
  25: { min: 1440, max: 2400 },
};

const conclusionMarkers: Record<AnswerLanguage, string[]> = {
  en: ['conclusion', 'conclusively'], gu: ['નિષ્કર્ષ'], mr: ['निष्कर्ष'], hi: ['निष्कर्ष'],
  ta: ['முடிவு', 'தீர்மானம்'], te: ['ముగింపు', 'ఉపసంహారం'], or: ['ଉପସଂହାର', 'ନିଷ୍କର୍ଷ'], kn: ['ಉಪಸಂಹಾರ', 'ತೀರ್ಮಾನ'],
};

function words(text: string): number { return text.trim().split(/\s+/).filter(Boolean).length; }

function headings(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => /^#{1,6}\s+/.test(line) || /^((I{1,3}|IV|V|VI|VII|VIII|IX|X)[.)]|\d+[.)])\s+/.test(line));
}

function protectedItems(source: string): string[] {
  const cases = source.match(/[A-Z][A-Za-z]+\s+v\.?\s+[A-Z][A-Za-z]+/g) || [];
  const maxims = source.match(/\b(?:Ubi jus ibi remedium|injuria sine damno|damnum sine injuria|distress damage feasant)\b/gi) || [];
  const citations = source.match(/\b(?:Section|Article|Rule)\s+\d+[A-Za-z]*/g) || [];
  return [...new Set([...cases, ...maxims, ...citations])];
}

export function verifyTranslation(source: string, translated: string, targetMarks: number, language: AnswerLanguage): TranslationCheck {
  const range = WORD_RANGES[targetMarks] || WORD_RANGES[25];
  const sourceHeadings = headings(source);
  const translatedHeadings = headings(translated);
  const missingProtectedItems = protectedItems(source).filter((item) => !translated.toLowerCase().includes(item.toLowerCase()));
  const missingConclusion = !conclusionMarkers[language].some((marker) => translated.toLowerCase().includes(marker.toLowerCase()));
  const issues: string[] = [];
  const wordCount = words(translated);
  if (wordCount < range.min || wordCount > range.max) issues.push(`Word count ${wordCount} is outside ${range.min}-${range.max}`);
  if (sourceHeadings.length > 0 && translatedHeadings.length < sourceHeadings.length) issues.push(`Only ${translatedHeadings.length}/${sourceHeadings.length} structural headings found`);
  if (missingProtectedItems.length) issues.push(`Missing protected legal items: ${missingProtectedItems.join(', ')}`);
  if (missingConclusion) issues.push('Conclusion heading or conclusion marker is missing');
  return { passed: issues.length === 0, wordCount, minWords: range.min, maxWords: range.max, sourceHeadingCount: sourceHeadings.length, translatedHeadingCount: translatedHeadings.length, missingProtectedItems, missingConclusion, issues };
}
