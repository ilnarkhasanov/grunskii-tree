import { describe, expect, it } from "vitest";

import { testTreeGraph as mockTreeGraph } from "./testTreeGraph";
import { filterCollapsedBranches } from "./filterCollapsedBranches";

describe("filterCollapsedBranches", () => {
  it("скрывает потомков, но оставляет выбранного человека и его партнера", () => {
    const parentId = mockTreeGraph.people[4].id;
    const result = filterCollapsedBranches(mockTreeGraph, new Set([parentId]));

    expect(result.people.some((person) => person.id === parentId)).toBe(true);
    expect(result.people.length).toBeLessThan(mockTreeGraph.people.length);
    expect(
      result.relationships.some(
        (relationship) =>
          relationship.kind === "parent_child" &&
          relationship.parent_id === parentId,
      ),
    ).toBe(false);
  });
});
