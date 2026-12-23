export function isLexicalJson(content: string): boolean {
  if (!content.startsWith("{")) return false;
  try {
    const parsed = JSON.parse(content);
    return parsed.root !== undefined;
  } catch {
    return false;
  }
}

export function extractMentionPersonIds(jsonString: string): string[] {
  try {
    const state = JSON.parse(jsonString);
    const ids = new Set<string>();
    function walk(node: Record<string, unknown>) {
      if (node.type === "mention" && typeof node.personId === "string") {
        ids.add(node.personId);
      }
      const children = node.children as
        | Record<string, unknown>[]
        | undefined;
      if (Array.isArray(children)) {
        children.forEach(walk);
      }
    }
    if (state.root) walk(state.root);
    return [...ids];
  } catch {
    return [];
  }
}
