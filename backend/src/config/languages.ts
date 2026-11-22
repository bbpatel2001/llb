// Keep these codes aligned with the UI locale values and ISO 639-1.
export const SUPPORTED_ANSWER_LANGUAGES = ['en', 'gu', 'mr', 'hi', 'ta', 'te', 'or', 'kn'] as const;
export type AnswerLanguage = (typeof SUPPORTED_ANSWER_LANGUAGES)[number];

export function isAnswerLanguage(value: unknown): value is AnswerLanguage {
  return typeof value === 'string' && (SUPPORTED_ANSWER_LANGUAGES as readonly string[]).includes(value);
}

export function getAnswerLanguage(value: unknown): AnswerLanguage {
  return isAnswerLanguage(value) ? value : 'en';
}
