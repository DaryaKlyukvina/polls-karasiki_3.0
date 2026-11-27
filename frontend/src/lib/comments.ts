import type { Comment } from "../api/types";

export interface CommentNode extends Comment {
  replies: Comment[];
}

/**
 * Комментарии приходят плоским списком с parent_id. Ответы показываем одним уровнем:
 * ответ на ответ прикрепляется к корневому комментарию ветки.
 */
export function buildTree(items: Comment[]): CommentNode[] {
  const byId = new Map(items.map((c) => [c.id, c]));
  const rootOf = (c: Comment): number => {
    let cur = c;
    const seen = new Set<number>();
    while (cur.parent_id && byId.has(cur.parent_id) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parent_id)!;
    }
    return cur.id;
  };
  const roots = new Map<number, CommentNode>();
  for (const c of items) if (!c.parent_id || !byId.has(c.parent_id)) roots.set(c.id, { ...c, replies: [] });
  for (const c of items) {
    if (roots.has(c.id)) continue;
    roots.get(rootOf(c))?.replies.push(c);
  }
  return [...roots.values()];
}
