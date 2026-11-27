import { describe, expect, it } from "vitest";
import type { Comment } from "../api/types";
import { buildTree } from "./comments";

const c = (id: number, parent_id: number | null): Comment => ({
  id, parent_id, poll_id: 1, text: `#${id}`, likes_count: 0, created_at: "", updated_at: "",
  author: { id: 1, nickname: "kot", avatar_url: null, created_at: "" },
});

describe("дерево комментариев", () => {
  it("ответы собираются под корневым комментарием", () => {
    const tree = buildTree([c(1, null), c(2, 1), c(3, null), c(4, 2)]);
    expect(tree.map((n) => n.id)).toEqual([1, 3]);
    expect(tree[0].replies.map((r) => r.id)).toEqual([2, 4]);
    expect(tree[1].replies).toEqual([]);
  });
  it("ответ, чей родитель на другой странице, показывается отдельно", () => {
    expect(buildTree([c(5, 99)]).map((n) => n.id)).toEqual([5]);
  });
});
