/** Return question text without an imported question label or identifier. */
export function cleanQuestionText(value: string): string {
  return value.trim().replace(
    /^\s*#?\s*(?:question|q|પ્રશ્ન)\s+[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*(?:\s*\([A-Za-z0-9]+\))?\s*[:.)-]\s*/i,
    '',
  ).trim();
}
