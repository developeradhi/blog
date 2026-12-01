export function extractTagsAndCleanContent(rawContent: string): {
  tags: string[];
  cleanContent: string;
} {
  if (!rawContent) return { tags: [], cleanContent: "" };
  const match = rawContent.match(/<!--\s*meta-tags:\s*(.*?)\s*-->\r?\n?/);
  const tags = match?.[1]
    ? match[1]
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  const cleanContent = rawContent.replace(/<!--\s*meta-tags:\s*.*?\s*-->\r?\n?/g, "");
  return { tags, cleanContent };
}
