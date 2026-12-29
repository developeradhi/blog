/**
 * Estimate reading time in minutes from plain text or markdown content.
 * Strips fenced code blocks and markdown syntax before counting words.
 */
export function estimateReadingTime(content: string, wordsPerMinute = 200): {
  words: number;
  minutes: number;
  label: string;
} {
  if (!content || typeof content !== 'string') {
    return { words: 0, minutes: 1, label: '1 min read' };
  }

  const cleaned = content
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~\-|]/g, ' ')
    .trim();

  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
  const minutes = Math.max(1, Math.ceil(words / wordsPerMinute));

  return {
    words,
    minutes,
    label: `${minutes} min read`,
  };
}
