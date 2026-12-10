import type { FlowGraph, TreeFlowNode } from "./adaptTreeGraph";

export type FamilyUnit = {
  id: string;
  generation: number;
  people: TreeFlowNode[];
  primaryParentFamilyId?: string;
};

export type FamilyLayoutModel = {
  families: TreeFlowNode[];
  membersByFamily: Map<string, string[]>;
  rootDistance: Map<string, number>;
  units: FamilyUnit[];
  unitById: Map<string, FamilyUnit>;
  unitByPerson: Map<string, string>;
  parentFamiliesByChild: Map<string, string[]>;
  childUnitsByFamily: Map<string, string[]>;
  layoutOrder: Map<string, number>;
};

const ORDER_OPTIMIZATION_PASSES = 6;

function buildNodeConnectionsMap(graph: FlowGraph) {
  const nodeConnectionsMap = new Map<string, Set<string>>();

  for (const edge of graph.edges) {
    const sourceNeighbors =
      nodeConnectionsMap.get(edge.source) ?? new Set<string>();
    sourceNeighbors.add(edge.target);
    nodeConnectionsMap.set(edge.source, sourceNeighbors);
    const targetNeighbors =
      nodeConnectionsMap.get(edge.target) ?? new Set<string>();
    targetNeighbors.add(edge.source);
    nodeConnectionsMap.set(edge.target, targetNeighbors);
  }

  return nodeConnectionsMap;
}

function distancesFrom(rootId: string | undefined, graph: FlowGraph) {
  const distance = new Map<string, number>();

  if (!rootId) return distance;

  const nodeConnectionsMap = buildNodeConnectionsMap(graph);
  const queue = [rootId];
  distance.set(rootId, 0);

  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    const nextDistance = (distance.get(current) ?? 0) + 1;

    for (const neighbor of nodeConnectionsMap.get(current) ?? []) {
      if (distance.has(neighbor)) continue;
      distance.set(neighbor, nextDistance);
      queue.push(neighbor);
    }
  }

  return distance;
}

function surnameSimilarity(left: string, right: string) {
  const normalize = (value: string) =>
    (value.trim().split(/\s+/)[0] ?? "")
      .toLocaleLowerCase("ru")
      .replace(/[^а-яёa-z]/g, "")
      .replace(/(ий|ый|ая|яя)$/u, "");
  const first = normalize(left);
  const second = normalize(right);
  let commonPrefix = 0;

  while (
    commonPrefix < first.length &&
    commonPrefix < second.length &&
    first[commonPrefix] === second[commonPrefix]
  ) {
    commonPrefix += 1;
  }

  return commonPrefix;
}

function personSurname(node: TreeFlowNode | undefined) {
  return node?.type === "person" ? (node.data.person.last_name ?? "") : "";
}

function partnerSideOrder(node: TreeFlowNode) {
  if (node.type !== "person") return 1;
  if (node.data.person.sex === "male") return 0;
  if (node.data.person.sex === "female") return 2;
  return 1;
}

function averageNeighborOrder(values: number[]) {
  return values.length > 0
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : undefined;
}

function optimizeUnitOrder(
  units: FamilyUnit[],
  parentFamiliesByChild: Map<string, string[]>,
  membersByFamily: Map<string, string[]>,
  unitByPerson: Map<string, string>,
  rootDistance: Map<string, number>,
  rootSurname: string,
) {
  const parentUnitsByUnit = new Map<string, Set<string>>();
  const childUnitsByUnit = new Map<string, Set<string>>();

  for (const unit of units) {
    const parents = parentUnitsByUnit.get(unit.id) ?? new Set<string>();

    for (const person of unit.people) {
      for (const familyId of parentFamiliesByChild.get(person.id) ?? []) {
        for (const parentId of membersByFamily.get(familyId) ?? []) {
          const parentUnitId = unitByPerson.get(parentId);
          if (parentUnitId && parentUnitId !== unit.id)
            parents.add(parentUnitId);
        }
      }
    }
    parentUnitsByUnit.set(unit.id, parents);

    for (const parentUnitId of parents) {
      const children = childUnitsByUnit.get(parentUnitId) ?? new Set<string>();
      children.add(unit.id);
      childUnitsByUnit.set(parentUnitId, children);
    }
  }

  const generations = new Map<number, FamilyUnit[]>();

  for (const unit of units) {
    generations.set(unit.generation, [
      ...(generations.get(unit.generation) ?? []),
      unit,
    ]);
  }

  const generationNumbers = [...generations.keys()].sort(
    (left, right) => left - right,
  );

  const rootSurnameSimilarity = (unit: FamilyUnit) =>
    Math.max(
      0,
      ...unit.people.map((person) =>
        surnameSimilarity(personSurname(person), rootSurname),
      ),
    );

  const distance = (unit: FamilyUnit) =>
    Math.min(
      ...unit.people.map(
        (person) => rootDistance.get(person.id) ?? Number.MAX_SAFE_INTEGER,
      ),
    );

  for (const generationUnits of generations.values()) {
    generationUnits.sort((left, right) => {
      const byDistance = distance(left) - distance(right);

      if (byDistance !== 0) return byDistance;
      const bySurnameSimilarity =
        rootSurnameSimilarity(right) - rootSurnameSimilarity(left);

      return bySurnameSimilarity !== 0
        ? bySurnameSimilarity
        : left.id.localeCompare(right.id);
    });
  }

  let order = new Map<string, number>();
  const refreshOrder = () => {
    order = new Map<string, number>();

    for (const generation of generationNumbers) {
      for (const [index, unit] of (
        generations.get(generation) ?? []
      ).entries()) {
        order.set(unit.id, index);
      }
    }
  };
  refreshOrder();

  const sortGeneration = (
    generation: number,
    neighborsByUnit: Map<string, Set<string>>,
  ) => {
    const generationUnits = generations.get(generation) ?? [];
    const previousOrder = new Map(order);

    generationUnits.sort((left, right) => {
      const score = (unit: FamilyUnit) =>
        averageNeighborOrder(
          [...(neighborsByUnit.get(unit.id) ?? [])]
            .map((neighborId) => previousOrder.get(neighborId))
            .filter((value): value is number => value !== undefined),
        );

      const leftScore = score(left);
      const rightScore = score(right);

      if (leftScore !== undefined || rightScore !== undefined) {
        if (leftScore === undefined) return 1;
        if (rightScore === undefined) return -1;
        if (leftScore !== rightScore) return leftScore - rightScore;
      }

      return (
        (previousOrder.get(left.id) ?? 0) -
          (previousOrder.get(right.id) ?? 0) || left.id.localeCompare(right.id)
      );
    });

    refreshOrder();
  };

  for (let pass = 0; pass < ORDER_OPTIMIZATION_PASSES; pass += 1) {
    for (const generation of generationNumbers.slice(1)) {
      sortGeneration(generation, parentUnitsByUnit);
    }
    for (const generation of [...generationNumbers].reverse().slice(1)) {
      sortGeneration(generation, childUnitsByUnit);
    }
  }

  return order;
}

export type StablePersonOrder = ReadonlyMap<string, number>;

export function createLayoutModel(
  graph: FlowGraph,
  stablePersonOrder?: StablePersonOrder,
): FamilyLayoutModel {
  const people = graph.nodes
    .filter((node) => node.type === "person")
    .sort((left, right) => left.id.localeCompare(right.id));

  const families = graph.nodes
    .filter((node) => node.type === "family")
    .sort((left, right) => left.id.localeCompare(right.id));

  const personIds = new Set(people.map((person) => person.id));
  const familyIds = new Set(families.map((family) => family.id));

  const membersByFamily = new Map(
    families.map((family) => [family.id, [] as string[]]),
  );

  const childrenByFamily = new Map(
    families.map((family) => [family.id, [] as string[]]),
  );

  // Один раз группирует связи по семьям и детям для быстрой и стабильной раскладки дерева
  for (const edge of graph.edges) {
    if (familyIds.has(edge.target) && personIds.has(edge.source)) {
      membersByFamily.get(edge.target)?.push(edge.source);
    }
    if (familyIds.has(edge.source) && personIds.has(edge.target)) {
      childrenByFamily.get(edge.source)?.push(edge.target);
    }
  }

  for (const ids of [
    ...membersByFamily.values(),
    ...childrenByFamily.values(),
  ]) {
    ids.sort((left, right) => left.localeCompare(right));
  }

  const generation = new Map(people.map((person) => [person.id, 0]));

  for (let pass = 0; pass < people.length; pass += 1) {
    let changed = false;

    for (const family of families) {
      const members = membersByFamily.get(family.id) ?? [];
      const familyGeneration = Math.max(
        0,
        ...members.map((id) => generation.get(id) ?? 0),
      );

      for (const member of members) {
        if ((generation.get(member) ?? 0) < familyGeneration) {
          generation.set(member, familyGeneration);
          changed = true;
        }
      }

      for (const child of childrenByFamily.get(family.id) ?? []) {
        if ((generation.get(child) ?? 0) < familyGeneration + 1) {
          generation.set(child, familyGeneration + 1);
          changed = true;
        }
      }
    }

    if (!changed) break;
  }

  const partnersByPerson = new Map<string, Set<string>>();

  for (const members of membersByFamily.values()) {
    for (const member of members) {
      const partners = partnersByPerson.get(member) ?? new Set<string>();

      for (const other of members) if (other !== member) partners.add(other);
      partnersByPerson.set(member, partners);
    }
  }

  const personById = new Map(people.map((person) => [person.id, person]));
  const visited = new Set<string>();
  const units: FamilyUnit[] = [];
  const unitByPerson = new Map<string, string>();

  for (const person of people) {
    if (visited.has(person.id)) continue;

    const unitPeople: TreeFlowNode[] = [];
    const queue = [person.id];

    visited.add(person.id);

    for (let index = 0; index < queue.length; index += 1) {
      const current = queue[index];
      const currentPerson = personById.get(current);

      if (currentPerson) unitPeople.push(currentPerson);

      for (const partner of partnersByPerson.get(current) ?? []) {
        if (visited.has(partner)) continue;
        visited.add(partner);
        queue.push(partner);
      }
    }

    const id = `unit:${unitPeople
      .map((item) => item.id)
      .sort()
      .join(":")}`;

    const unit: FamilyUnit = {
      id,
      people: unitPeople,
      generation: Math.max(
        0,
        ...unitPeople.map((item) => generation.get(item.id) ?? 0),
      ),
    };

    units.push(unit);

    for (const item of unitPeople) unitByPerson.set(item.id, id);
  }

  const unitById = new Map(units.map((unit) => [unit.id, unit]));

  const focusId = people.find(
    (person) => person.type === "person" && person.data.isLayoutFocus,
  )?.id;

  const rootSurname = focusId ? personSurname(personById.get(focusId)) : "";
  const rootDistance = distancesFrom(focusId, graph);
  const parentFamiliesByChild = new Map<string, string[]>();

  for (const [familyId, children] of childrenByFamily) {
    for (const child of children) {
      parentFamiliesByChild.set(child, [
        ...(parentFamiliesByChild.get(child) ?? []),
        familyId,
      ]);
    }
  }

  const childUnitsByFamily = new Map<string, string[]>();

  for (const unit of units) {
    const closestDistance = Math.min(
      ...unit.people.map(
        (person) => rootDistance.get(person.id) ?? Number.MAX_SAFE_INTEGER,
      ),
    );

    const anchorPeople = unit.people.filter(
      (person) =>
        (rootDistance.get(person.id) ?? Number.MAX_SAFE_INTEGER) ===
        closestDistance,
    );

    const bestSurnameSimilarity = Math.max(
      0,
      ...anchorPeople.map((person) =>
        surnameSimilarity(personSurname(person), rootSurname),
      ),
    );

    const primaryAnchors = anchorPeople.filter(
      (person) =>
        surnameSimilarity(personSurname(person), rootSurname) ===
        bestSurnameSimilarity,
    );

    const anchorId = primaryAnchors[0]?.id;
    const candidates = primaryAnchors.flatMap(
      (person) => parentFamiliesByChild.get(person.id) ?? [],
    );

    const primaryParentFamilyId = candidates.sort((left, right) => {
      const familyDistance = (familyId: string) =>
        Math.min(
          ...(membersByFamily.get(familyId) ?? []).map(
            (id) => rootDistance.get(id) ?? Number.MAX_SAFE_INTEGER,
          ),
        );

      return familyDistance(left) - familyDistance(right);
    })[0];

    unit.primaryParentFamilyId = primaryParentFamilyId;

    if (anchorId) {
      const partnerDistance = new Map<string, number>([[anchorId, 0]]);
      const queue = [anchorId];

      for (let index = 0; index < queue.length; index += 1) {
        const current = queue[index];
        const nextDistance = (partnerDistance.get(current) ?? 0) + 1;

        for (const partner of partnersByPerson.get(current) ?? []) {
          if (partnerDistance.has(partner)) continue;
          partnerDistance.set(partner, nextDistance);
          queue.push(partner);
        }
      }
      unit.people.sort(
        (left, right) =>
          (partnerDistance.get(right.id) ?? 0) -
          (partnerDistance.get(left.id) ?? 0),
      );
    }
    if (stablePersonOrder) {
      unit.people.sort((left, right) => {
        const leftOrder = stablePersonOrder.get(left.id);
        const rightOrder = stablePersonOrder.get(right.id);

        if (leftOrder === undefined && rightOrder === undefined) return 0;
        if (leftOrder === undefined) return 1;
        if (rightOrder === undefined) return -1;

        return leftOrder - rightOrder;
      });
    }

    // Правило проекта для супружеских блоков: все мужчины слева, все женщины
    // справа. Стабильная сортировка сохраняет прежний порядок внутри группы.
    unit.people.sort(
      (left, right) => partnerSideOrder(left) - partnerSideOrder(right),
    );

    if (primaryParentFamilyId) {
      childUnitsByFamily.set(primaryParentFamilyId, [
        ...(childUnitsByFamily.get(primaryParentFamilyId) ?? []),
        unit.id,
      ]);
    }
  }

  for (const childUnitIds of childUnitsByFamily.values()) {
    childUnitIds.sort((leftId, rightId) => {
      const unitFor = (unitId: string) => unitById.get(unitId);
      const rootSimilarity = (unitId: string) => {
        const unit = unitFor(unitId);

        return Math.max(
          0,
          ...(unit?.people.map((person) =>
            surnameSimilarity(personSurname(person), rootSurname),
          ) ?? []),
        );
      };

      const bySurnameSimilarity =
        rootSimilarity(rightId) - rootSimilarity(leftId);
      if (bySurnameSimilarity !== 0) return bySurnameSimilarity;

      const distance = (unitId: string) =>
        Math.min(
          ...(unitFor(unitId)?.people.map(
            (person) => rootDistance.get(person.id) ?? Number.MAX_SAFE_INTEGER,
          ) ?? [Number.MAX_SAFE_INTEGER]),
        );

      const byDistance = distance(leftId) - distance(rightId);

      return byDistance !== 0 ? byDistance : leftId.localeCompare(rightId);
    });
  }

  const layoutOrder = stablePersonOrder
    ? new Map(
        units.map((unit, fallbackOrder) => {
          const savedOrders = unit.people
            .map((person) => stablePersonOrder.get(person.id))
            .filter((order): order is number => order !== undefined);
          return [
            unit.id,
            savedOrders.length > 0 ? Math.min(...savedOrders) : fallbackOrder,
          ];
        }),
      )
    : optimizeUnitOrder(
        units,
        parentFamiliesByChild,
        membersByFamily,
        unitByPerson,
        rootDistance,
        rootSurname,
      );

  for (const childUnitIds of childUnitsByFamily.values()) {
    childUnitIds.sort(
      (left, right) => {
        // Выбранный человек служит левой опорной точкой своей родительской
        // семьи. Поэтому его блок идет первым, а ветви родных братьев и
        // сестер продолжают дерево вправо, не сдвигая выбранного человека.
        const leftContainsRoot = left === unitByPerson.get(focusId ?? "");
        const rightContainsRoot = right === unitByPerson.get(focusId ?? "");

        if (leftContainsRoot !== rightContainsRoot) {
          return leftContainsRoot ? -1 : 1;
        }

        return (
          (layoutOrder.get(left) ?? 0) - (layoutOrder.get(right) ?? 0) ||
          left.localeCompare(right)
        );
      },
    );
  }
  return {
    families,
    membersByFamily,
    rootDistance,
    units,
    unitById,
    unitByPerson,
    parentFamiliesByChild,
    childUnitsByFamily,
    layoutOrder,
  };
}

// Функция один раз вычисляет стабильный порядок людей в дереве
export function createStablePersonOrder(graph: FlowGraph) {
  const model = createLayoutModel(graph);
  const personOrderStep =
    Math.max(0, ...model.units.map((unit) => unit.people.length)) + 1;

  return new Map(
    model.units.flatMap((unit) => {
      const unitOrder = model.layoutOrder.get(unit.id) ?? 0;

      return unit.people.map(
        (person, personIndex) =>
          [person.id, unitOrder * personOrderStep + personIndex] as const,
      );
    }),
  );
}
