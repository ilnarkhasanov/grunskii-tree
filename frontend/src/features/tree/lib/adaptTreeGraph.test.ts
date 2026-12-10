import { describe, expect, it } from "vitest";

import { testTreeGraph as mockTreeGraph } from "./testTreeGraph";
import type { TreeGraph } from "../model/types";
import { adaptTreeGraph } from "./adaptTreeGraph";

describe("adaptTreeGraph", () => {
  it("создает узлы людей и семей", () => {
    const result = adaptTreeGraph(mockTreeGraph);

    const personNodes = result.nodes.filter((node) => node.type === "person");
    const familyNodes = result.nodes.filter((node) => node.type === "family");

    expect(personNodes).toHaveLength(mockTreeGraph.people.length);
    expect(familyNodes).toHaveLength(3);
    expect(
      personNodes.find(
        (node) => node.id === mockTreeGraph.tree.session_person_id,
      )?.data.isSessionPerson,
    ).toBe(true);
  });

  it("соединяет общих детей с семьей родителей", () => {
    const result = adaptTreeGraph(mockTreeGraph);
    const alexander = mockTreeGraph.people[4];
    const elena = mockTreeGraph.people[5];
    const anna = mockTreeGraph.people[6];
    const familyId = `family:${[alexander.id, elena.id].sort().join(":")}`;

    expect(result.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: alexander.id, target: familyId }),
        expect.objectContaining({ source: elena.id, target: familyId }),
        expect.objectContaining({ source: familyId, target: anna.id }),
      ]),
    );
  });

  it("задает разные цвета связям партнеров и родителей с детьми", () => {
    const result = adaptTreeGraph(mockTreeGraph);
    const partnerEdge = result.edges.find((edge) =>
      edge.id.startsWith("parent:"),
    );
    const childEdge = result.edges.find((edge) => edge.id.startsWith("child:"));

    expect(partnerEdge?.style).toMatchObject({
      stroke: "#c98b62",
      strokeWidth: 2.5,
    });
    expect(childEdge?.style).toMatchObject({
      stroke: "#8fa68e",
      strokeWidth: 2.5,
    });
  });

  it("поддерживает ребенка с одним известным родителем", () => {
    const parent = mockTreeGraph.people[0];
    const child = mockTreeGraph.people[6];
    const graph: TreeGraph = {
      tree: mockTreeGraph.tree,
      people: [parent, child],
      relationships: [
        {
          id: "relationship-1",
          tree_id: mockTreeGraph.tree.id,
          kind: "parent_child",
          parent_id: parent.id,
          child_id: child.id,
          parentage: "unknown",
        },
      ],
    };

    const result = adaptTreeGraph(graph);
    const familyId = `family:${parent.id}`;

    expect(result.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: familyId, type: "family" }),
      ]),
    );
    expect(result.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: parent.id, target: familyId }),
        expect.objectContaining({ source: familyId, target: child.id }),
      ]),
    );
  });

  it("рисует связь с приемным родителем пунктиром", () => {
    const parent = mockTreeGraph.people[0];
    const child = mockTreeGraph.people[6];
    const graph: TreeGraph = {
      tree: mockTreeGraph.tree,
      people: [parent, child],
      relationships: [
        {
          id: "adoptive-relationship",
          tree_id: mockTreeGraph.tree.id,
          kind: "parent_child",
          parent_id: parent.id,
          child_id: child.id,
          parentage: "adoptive",
        },
      ],
    };

    const result = adaptTreeGraph(graph);
    const childEdge = result.edges.find((edge) => edge.id.startsWith("child:"));

    expect(childEdge?.style).toMatchObject({ strokeDasharray: "9 7" });
    expect(childEdge?.data).toMatchObject({
      parentages: ["adoptive"],
      isNonBiological: true,
    });
  });

  it("игнорирует связи с отсутствующими людьми", () => {
    const graph: TreeGraph = {
      ...mockTreeGraph,
      relationships: [
        {
          id: "relationship-1",
          tree_id: mockTreeGraph.tree.id,
          kind: "parent_child",
          parent_id: mockTreeGraph.people[0].id,
          child_id: "missing-person",
          parentage: "unknown",
        },
      ],
    };

    const result = adaptTreeGraph(graph);

    expect(result.nodes.every((node) => node.type === "person")).toBe(true);
    expect(result.edges).toHaveLength(0);
  });
});
