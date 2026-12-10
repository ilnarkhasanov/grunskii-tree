import { describe, expect, it } from "vitest";

import { testTreeGraph as mockTreeGraph } from "./testTreeGraph";
import type {
  ParentChildRelationship,
  Person,
  TreeGraph,
} from "../model/types";
import { filterGenerations } from "./filterGenerations";

const sessionPersonId = mockTreeGraph.tree.session_person_id;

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
  it("ограничивает только предков и сохраняет всех потомков", () => {
    const parentId = mockTreeGraph.people[0].id;
    const childId = mockTreeGraph.people[6].id;
    const grandparent = relative("grandparent", "Прадедушка");
    const greatGrandparent = relative("great-grandparent", "Прапрадедушка");
    const grandchild = relative("grandchild", "Внук");
    const graph: TreeGraph = {
      ...mockTreeGraph,
      people: [
        ...mockTreeGraph.people,
        grandparent,
        greatGrandparent,
        grandchild,
      ],
      relationships: [
        ...mockTreeGraph.relationships,
        parentChild("grandparent-link", grandparent.id, parentId),
        parentChild(
          "great-grandparent-link",
          greatGrandparent.id,
          grandparent.id,
        ),
        parentChild("grandchild-link", childId, grandchild.id),
      ],
    };

    const result = filterGenerations(graph, 2);
    const visibleIds = new Set(result.people.map((person) => person.id));

    expect(visibleIds.has(sessionPersonId)).toBe(true);
    expect(visibleIds.has(parentId)).toBe(true);
    expect(visibleIds.has(childId)).toBe(true);
    expect(visibleIds.has(grandparent.id)).toBe(true);
    expect(visibleIds.has(greatGrandparent.id)).toBe(false);
    expect(visibleIds.has(grandchild.id)).toBe(true);
  });

  it("строит ветви относительно выбранного человека", () => {
    const selectedId = mockTreeGraph.people[0].id;
    const result = filterGenerations(mockTreeGraph, null, selectedId);
    const visibleIds = new Set(result.people.map((person) => person.id));

    expect(visibleIds.has(selectedId)).toBe(true);
    expect(visibleIds.has(mockTreeGraph.tree.session_person_id)).toBe(true);
    expect(visibleIds.has(mockTreeGraph.people[5].id)).toBe(true);
    expect(visibleIds.has(mockTreeGraph.people[2].id)).toBe(false);
    expect(visibleIds.has(mockTreeGraph.people[3].id)).toBe(false);
  });

  it("сохраняет братьев, сестёр и их нисходящие ветви", () => {
    const selectedId = mockTreeGraph.people[6].id;
    const siblingId = mockTreeGraph.people[7].id;
    const result = filterGenerations(mockTreeGraph, 2, selectedId);
    const visibleIds = new Set(result.people.map((person) => person.id));

    expect(visibleIds.has(selectedId)).toBe(true);
    expect(visibleIds.has(siblingId)).toBe(true);
  });

  it("не добавляет другого супруга предка и детей от другой пары", () => {
    const selectedId = mockTreeGraph.people[6].id;
    const selectedParentId = mockTreeGraph.tree.session_person_id;
    const otherPartner = relative("other-partner", "Другая супруга");
    const halfSibling = relative("half-sibling", "Единокровный брат");
    const graph: TreeGraph = {
      ...mockTreeGraph,
      people: [...mockTreeGraph.people, otherPartner, halfSibling],
      relationships: [
        ...mockTreeGraph.relationships,
        {
          id: "other-partner-link",
          tree_id: mockTreeGraph.tree.id,
          kind: "partner",
          person_a_id: selectedParentId,
          person_b_id: otherPartner.id,
          partnership: "married",
        },
        parentChild("half-sibling-parent-1", selectedParentId, halfSibling.id),
        parentChild("half-sibling-parent-2", otherPartner.id, halfSibling.id),
      ],
    };

    const result = filterGenerations(graph, 2, selectedId);
    const visibleIds = new Set(result.people.map((person) => person.id));

    expect(visibleIds.has(otherPartner.id)).toBe(false);
    expect(visibleIds.has(halfSibling.id)).toBe(false);
  });
});
