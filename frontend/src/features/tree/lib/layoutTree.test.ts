import { describe, expect, it } from "vitest";
import fullGraph from "../../../../public/mock-data/alexey-tree.json";

import { testTreeGraph as mockTreeGraph } from "./testTreeGraph";
import type { Person, TreeGraph } from "../model/types";
import { adaptTreeGraph } from "./adaptTreeGraph";
import { filterGenerations } from "./filterGenerations";
import { layoutTree } from "./layoutTree";
import { createLayoutModel, createStablePersonOrder } from "./treeLayoutModel";

describe("layoutTree", () => {
  it("задает координаты каждому узлу", async () => {
    const source = adaptTreeGraph(mockTreeGraph);
    const result = await layoutTree(source);

    expect(result.nodes).toHaveLength(source.nodes.length);
    for (const node of result.nodes) {
      expect(Number.isFinite(node.position.x)).toBe(true);
      expect(Number.isFinite(node.position.y)).toBe(true);
    }
  });

  it("размещает детей ниже родителей", async () => {
    const result = await layoutTree(adaptTreeGraph(mockTreeGraph));
    const anna = mockTreeGraph.people[6];
    const alexander = mockTreeGraph.people[4];
    const elena = mockTreeGraph.people[5];
    const familyId = `family:${[alexander.id, elena.id].sort().join(":")}`;
    const familyNode = result.nodes.find((node) => node.id === familyId);
    const childNode = result.nodes.find((node) => node.id === anna.id);

    expect(familyNode).toBeDefined();
    expect(childNode).toBeDefined();
    expect(childNode!.position.y).toBeGreaterThan(familyNode!.position.y);
    expect(
      result.edges.some((edge) =>
        (edge.data as { treePath?: string } | undefined)?.treePath?.includes(
          " Q ",
        ),
      ),
    ).toBe(true);
  });

  it("размещает родителей главного человека рядом и выше него", async () => {
    const result = await layoutTree(adaptTreeGraph(mockTreeGraph));
    const sessionPerson = result.nodes.find(
      (node) => node.id === mockTreeGraph.tree.session_person_id,
    );
    const firstParent = result.nodes.find(
      (node) => node.id === mockTreeGraph.people[0].id,
    );
    const secondParent = result.nodes.find(
      (node) => node.id === mockTreeGraph.people[1].id,
    );

    expect(sessionPerson).toBeDefined();
    expect(firstParent).toBeDefined();
    expect(secondParent).toBeDefined();
    expect(firstParent!.position.y).toBe(secondParent!.position.y);
    expect(Math.abs(firstParent!.position.x - secondParent!.position.x)).toBe(
      344,
    );
    expect(sessionPerson!.position.y).toBeGreaterThan(firstParent!.position.y);
  });

  it("размещает каждого партнера рядом с его родительской веткой", async () => {
    const result = await layoutTree(adaptTreeGraph(mockTreeGraph));
    const firstPartner = result.nodes.find(
      (node) => node.id === mockTreeGraph.people[4].id,
    )!;
    const secondPartner = result.nodes.find(
      (node) => node.id === mockTreeGraph.people[5].id,
    )!;
    const firstParents = mockTreeGraph.people
      .slice(0, 2)
      .map((person) => result.nodes.find((node) => node.id === person.id)!);
    const secondParents = mockTreeGraph.people
      .slice(2, 4)
      .map((person) => result.nodes.find((node) => node.id === person.id)!);
    const branchCenter = (parents: typeof firstParents) =>
      parents.reduce((sum, parent) => sum + parent.position.x + 140, 0) /
      parents.length;

    expect(
      Math.abs(branchCenter(firstParents) - (firstPartner.position.x + 140)),
    ).toBeLessThanOrEqual(688);
    expect(
      Math.abs(branchCenter(secondParents) - (secondPartner.position.x + 140)),
    ).toBeLessThanOrEqual(688);
  });

  it("сохраняет расположение при другом порядке данных с бэкенда", async () => {
    const original = await layoutTree(adaptTreeGraph(mockTreeGraph));
    const shuffled: TreeGraph = {
      ...mockTreeGraph,
      people: [...mockTreeGraph.people].reverse(),
      relationships: [...mockTreeGraph.relationships].reverse(),
    };
    const reordered = await layoutTree(adaptTreeGraph(shuffled));
    const originalPositions = new Map(
      original.nodes.map((node) => [node.id, node.position]),
    );

    for (const node of reordered.nodes) {
      expect(node.position).toEqual(originalPositions.get(node.id));
    }
  });

  it("не сдвигает выбранную карточку при изменении видимой части дерева", async () => {
    const source = adaptTreeGraph(mockTreeGraph);
    const initial = await layoutTree(source);
    const sessionPersonId = mockTreeGraph.tree.session_person_id;
    const initialSessionPerson = initial.nodes.find(
      (node) => node.id === sessionPersonId,
    )!;
    const reduced = {
      nodes: source.nodes.filter(
        (node) => node.id !== mockTreeGraph.people[7].id,
      ),
      edges: source.edges.filter(
        (edge) =>
          edge.source !== mockTreeGraph.people[7].id &&
          edge.target !== mockTreeGraph.people[7].id,
      ),
    };
    const updated = await layoutTree(reduced, {
      stableAnchor: {
        id: sessionPersonId,
        position: initialSessionPerson.position,
      },
    });
    const updatedSessionPerson = updated.nodes.find(
      (node) => node.id === sessionPersonId,
    )!;

    expect(updatedSessionPerson.position).toEqual(initialSessionPerson.position);
  });

  it("повторно выравнивает родителей по центру над детьми", async () => {
    const result = await layoutTree(adaptTreeGraph(fullGraph as TreeGraph));
    const parentIds = ["I1023894", "I207450"];
    const childIds = [
      "I123698",
      "I815300",
      "I821728",
      "I252619",
      "I60450",
      "I940174",
    ];
    const positionsFor = (ids: string[]) =>
      ids.map((id) => result.nodes.find((node) => node.id === id)!.position.x);
    const centerOf = (positions: number[]) =>
      (Math.min(...positions) + Math.max(...positions)) / 2;

    expect(centerOf(positionsFor(parentIds))).toBeCloseTo(
      centerOf(positionsFor(childIds)),
    );
  });

  it("строит ветви братьев и сестер вправо от выбранного человека", async () => {
    const selectedPersonId = "I216382"; // Ростилов Анатолий
    const siblingIds = ["I860769", "I16036"];
    const visibleGraph = filterGenerations(
      fullGraph as TreeGraph,
      null,
      selectedPersonId,
    );
    const fullAdaptedGraph = adaptTreeGraph(
      fullGraph as TreeGraph,
      selectedPersonId,
    );
    const result = await layoutTree(
      adaptTreeGraph(visibleGraph, selectedPersonId),
      { stablePersonOrder: createStablePersonOrder(fullAdaptedGraph) },
    );
    const selected = result.nodes.find(
      (node) => node.id === selectedPersonId,
    )!;

    for (const siblingId of siblingIds) {
      const sibling = result.nodes.find((node) => node.id === siblingId)!;
      expect(sibling.position.x).toBeGreaterThan(selected.position.x);
    }
  });

  it("сохраняет порядок семей после сворачивания ветки", () => {
    const source = adaptTreeGraph(mockTreeGraph);
    const stablePersonOrder = createStablePersonOrder(source);
    const hiddenPersonId = mockTreeGraph.people[7].id;
    const reduced = {
      nodes: source.nodes.filter((node) => node.id !== hiddenPersonId),
      edges: source.edges.filter(
        (edge) =>
          edge.source !== hiddenPersonId && edge.target !== hiddenPersonId,
      ),
    };
    const reducedModel = createLayoutModel(reduced, stablePersonOrder);

    for (const unit of reducedModel.units) {
      const savedOrders = unit.people.map((person) =>
        stablePersonOrder.get(person.id),
      );
      expect(savedOrders.every((order) => order !== undefined)).toBe(true);
      expect(savedOrders).toEqual(
        [...(savedOrders as number[])].sort((left, right) => left - right),
      );
      expect(new Set(savedOrders).size).toBe(savedOrders.length);
      expect(reducedModel.layoutOrder.get(unit.id)).toBe(
        Math.min(...(savedOrders as number[])),
      );
    }
  });

  it("создает отдельные связи для разных партнеров", async () => {
    const alexander = mockTreeGraph.people[4];
    const secondPartner: Person = {
      ...mockTreeGraph.people[3],
      id: "10000000-0000-4000-8000-000000000009",
      first_name: "Мария",
      last_name: "Петрова",
    };
    const secondChild: Person = {
      ...mockTreeGraph.people[7],
      id: "10000000-0000-4000-8000-000000000010",
      first_name: "Борис",
      last_name: "Морозов",
    };
    const graph: TreeGraph = {
      ...mockTreeGraph,
      people: [...mockTreeGraph.people, secondPartner, secondChild],
      relationships: [
        ...mockTreeGraph.relationships,
        {
          id: "20000000-0000-4000-8000-000000000012",
          tree_id: mockTreeGraph.tree.id,
          kind: "partner",
          person_a_id: alexander.id,
          person_b_id: secondPartner.id,
          partnership: "married",
        },
        {
          id: "20000000-0000-4000-8000-000000000013",
          tree_id: mockTreeGraph.tree.id,
          kind: "parent_child",
          parent_id: alexander.id,
          child_id: secondChild.id,
          parentage: "biological",
        },
        {
          id: "20000000-0000-4000-8000-000000000014",
          tree_id: mockTreeGraph.tree.id,
          kind: "parent_child",
          parent_id: secondPartner.id,
          child_id: secondChild.id,
          parentage: "biological",
        },
      ],
    };

    const result = await layoutTree(adaptTreeGraph(graph));
    const firstFamilyId = `family:${[alexander.id, mockTreeGraph.people[5].id].sort().join(":")}`;
    const secondFamilyId = `family:${[alexander.id, secondPartner.id].sort().join(":")}`;
    const firstFamily = result.nodes.find((node) => node.id === firstFamilyId);
    const secondFamily = result.nodes.find(
      (node) => node.id === secondFamilyId,
    );
    const child = result.nodes.find((node) => node.id === secondChild.id);
    const sharedPartner = result.nodes.find((node) => node.id === alexander.id);
    const firstPartner = result.nodes.find(
      (node) => node.id === mockTreeGraph.people[5].id,
    );
    const otherPartner = result.nodes.find(
      (node) => node.id === secondPartner.id,
    );

    expect(firstFamily).toBeDefined();
    expect(secondFamily).toBeDefined();
    expect(firstFamily!.position.x).not.toBe(secondFamily!.position.x);
    expect(child!.position.y).toBeGreaterThan(secondFamily!.position.y);
    expect(sharedPartner).toBeDefined();
    expect(firstPartner).toBeDefined();
    expect(otherPartner).toBeDefined();
    expect(sharedPartner!.position.x).toBeLessThan(
      Math.min(firstPartner!.position.x, otherPartner!.position.x),
    );
    const distantPartnerEdge = result.edges.find(
      (edge) => edge.target === secondFamilyId && edge.data?.treePath,
    );
    const distantPartnerPath = String(distantPartnerEdge?.data?.treePath);

    expect(distantPartnerPath.match(/M /g)).toHaveLength(2);
    expect(secondFamily!.position.x).toBeGreaterThan(
      firstPartner!.position.x + 280,
    );
    expect(secondFamily!.position.x + 12).toBeLessThan(
      otherPartner!.position.x,
    );
  });

  it("размещает нескольких мужей слева от жены", async () => {
    const wife = mockTreeGraph.people[5];
    const secondHusband: Person = {
      ...mockTreeGraph.people[4],
      id: "10000000-0000-4000-8000-000000000011",
      first_name: "Сергей",
      last_name: "Петров",
    };
    const graph: TreeGraph = {
      ...mockTreeGraph,
      people: [...mockTreeGraph.people, secondHusband],
      relationships: [
        ...mockTreeGraph.relationships,
        {
          id: "20000000-0000-4000-8000-000000000015",
          tree_id: mockTreeGraph.tree.id,
          kind: "partner",
          person_a_id: secondHusband.id,
          person_b_id: wife.id,
          partnership: "married",
        },
      ],
    };

    const result = await layoutTree(adaptTreeGraph(graph));
    const wifeNode = result.nodes.find((node) => node.id === wife.id)!;
    const husbandNodes = [mockTreeGraph.people[4].id, secondHusband.id].map(
      (id) => result.nodes.find((node) => node.id === id)!,
    );

    expect(
      husbandNodes.every((husband) => husband.position.x < wifeNode.position.x),
    ).toBe(true);
  });

  it("не рисует пустую линию у пары без детей", async () => {
    const graph: TreeGraph = {
      ...mockTreeGraph,
      people: mockTreeGraph.people.slice(0, 2),
      relationships: mockTreeGraph.relationships.slice(0, 1),
    };
    const result = await layoutTree(adaptTreeGraph(graph));
    const partnerEdges = result.edges.filter((edge) =>
      edge.id.startsWith("parent:"),
    );
    const visiblePaths = partnerEdges
      .map((edge) => (edge.data as { treePath?: string } | undefined)?.treePath)
      .filter(Boolean);

    expect(visiblePaths).toHaveLength(1);
    expect(visiblePaths[0]?.match(/ L /g)).toHaveLength(1);
  });
});
