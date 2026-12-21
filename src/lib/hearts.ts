const HEART_REGEX =
  /[\u{2764}\u{1F495}\u{1F496}\u{1F497}\u{1F498}\u{1F499}\u{1F49A}\u{1F49B}\u{1F49C}\u{1F49D}\u{1F49E}\u{1F49F}\u{1F5A4}\u{1F90D}\u{1F90E}\u{1FA75}\u{1FA76}\u{1FA77}\u{1FAF6}\u{2665}\u{2763}]/u;

export function containsHeartEmoji(text: string | null | undefined): boolean {
  if (!text) return false;
  return HEART_REGEX.test(text);
}
