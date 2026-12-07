import { describe, expect, it } from "vitest";

import { testTreeGraph as mockTreeGraph } from "./testTreeGraph";
import type {
  ParentChildRelationship,
  Person,
  TreeGraph,
} from "../model/types";
import { filterGenerations } from "./filterGenerations";

const rootId = mockTreeGraph.tree.root_person_id;

const relative = (id: string, firstName: string): Person => ({
  ...mockTreeGraph.people[0],
  id,
  first_name: firstName,
});

const parentChild = (
  id: string,
  parentId: string,
  childId: string,
): ParentChildRelationship => ({
  id,
  tree_id: mockTreeGraph.tree.id,
  kind: "parent_child",
  parent_id: parentId,
  child_id: childId,
  parentage: "biological",
});

describe("filterGenerations", () => {
  it("оставляет только выбранное количество поколений вокруг главного человека", () => {
    const parentId = mockTreeGraph.people[0].id;
    const childId = mockTreeGraph.people[6].id;
    const grandparent = relative("grandparent", "Прадедушка");
    const grandchild = relative("grandchild", "Внук");
    const graph: TreeGraph = {
      ...mockTreeGraph,
      people: [...mockTreeGraph.people, grandparent, grandchild],
      relationships: [
        ...mockTreeGraph.relationships,
        parentChild("grandparent-link", grandparent.id, parentId),
        parentChild("grandchild-link", childId, grandchild.id),
      ],
    };

    const result = filterGenerations(graph, 1);
    const visibleIds = new Set(result.people.map((person) => person.id));

    expect(visibleIds.has(rootId)).toBe(true);
    expect(visibleIds.has(parentId)).toBe(true);
    expect(visibleIds.has(childId)).toBe(true);
    expect(visibleIds.has(grandparent.id)).toBe(false);
    expect(visibleIds.has(grandchild.id)).toBe(false);
  });

  it("не фильтрует дерево при выборе всех поколений", () => {
    expect(filterGenerations(mockTreeGraph, null)).toBe(mockTreeGraph);
  });
});
