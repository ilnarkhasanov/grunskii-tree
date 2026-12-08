import { describe, expect, it } from "vitest";
import fullGraph from "../../../../public/mock-data/alexey-tree.json";

import { testTreeGraph as mockTreeGraph } from "./testTreeGraph";
import type { Person, TreeGraph } from "../model/types";
import { adaptTreeGraph } from "./adaptTreeGraph";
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
    const root = result.nodes.find(
      (node) => node.id === mockTreeGraph.tree.root_person_id,
    );
    const firstParent = result.nodes.find(
      (node) => node.id === mockTreeGraph.people[0].id,
    );
    const secondParent = result.nodes.find(
      (node) => node.id === mockTreeGraph.people[1].id,
    );

    expect(root).toBeDefined();
    expect(firstParent).toBeDefined();
    expect(secondParent).toBeDefined();
    expect(firstParent!.position.y).toBe(secondParent!.position.y);
    expect(Math.abs(firstParent!.position.x - secondParent!.position.x)).toBe(
      344,
    );
    expect(root!.position.y).toBeGreaterThan(firstParent!.position.y);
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
    const rootId = mockTreeGraph.tree.root_person_id;
    const initialRoot = initial.nodes.find((node) => node.id === rootId)!;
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
      stableAnchor: { id: rootId, position: initialRoot.position },
    });
    const updatedRoot = updated.nodes.find((node) => node.id === rootId)!;

    expect(updatedRoot.position).toEqual(initialRoot.position);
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
    expect(sharedPartner!.position.x).toBeGreaterThan(
      Math.min(firstPartner!.position.x, otherPartner!.position.x),
    );
    expect(sharedPartner!.position.x).toBeLessThan(
      Math.max(firstPartner!.position.x, otherPartner!.position.x),
    );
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
