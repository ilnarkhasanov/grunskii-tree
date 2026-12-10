import type { FlowGraph, TreeFlowNode } from "./adaptTreeGraph";
import {
  FAMILY_BRANCH_GAP,
  FAMILY_SIZE,
  FOREST_GAP,
  LEVEL_GAP,
  orthogonalPath,
  partnerPath,
  PERSON_GAP,
  PERSON_HEIGHT,
  PERSON_WIDTH,
  SIBLING_GAP,
} from "./treeLayoutGeometry";

import {
  createLayoutModel,
  type FamilyLayoutModel,
  type FamilyUnit,
  type StablePersonOrder,
} from "./treeLayoutModel";

function unitWidth(unit: FamilyUnit) {
  return (
    unit.people.length * PERSON_WIDTH +
    Math.max(0, unit.people.length - 1) * PERSON_GAP
  );
}

function familyIdsForUnit(unit: FamilyUnit, model: FamilyLayoutModel) {
  const peopleIds = new Set(unit.people.map((person) => person.id));

  const personOrder = new Map(
    unit.people.map((person, index) => [person.id, index]),
  );

  return model.families
    .filter((family) =>
      (model.membersByFamily.get(family.id) ?? []).some((id) =>
        peopleIds.has(id),
      ),
    )
    .map((family) => family.id)
    .sort((left, right) => {
      const familyOrder = (familyId: string) => {
        const orders = (model.membersByFamily.get(familyId) ?? [])
          .filter((id) => peopleIds.has(id))
          .map((id) => personOrder.get(id) ?? 0);

        return orders.length > 0
          ? orders.reduce((sum, order) => sum + order, 0) / orders.length
          : 0;
      };

      return familyOrder(left) - familyOrder(right);
    });
}

function calculateBranchWidths(model: FamilyLayoutModel) {
  const widthByUnit = new Map<string, number>();
  const visiting = new Set<string>();

  const calculate = (unitId: string): number => {
    const cached = widthByUnit.get(unitId);

    if (cached !== undefined) return cached;

    const unit = model.unitById.get(unitId);

    if (!unit || visiting.has(unitId)) return PERSON_WIDTH;

    visiting.add(unitId);

    const familyWidths = familyIdsForUnit(unit, model)
      .map((familyId) => {
        const childWidths = (model.childUnitsByFamily.get(familyId) ?? []).map(
          calculate,
        );

        if (childWidths.length === 0) return 0;
        return (
          childWidths.reduce((sum, width) => sum + width, 0) +
          (childWidths.length - 1) * SIBLING_GAP
        );
      })
      .filter((width) => width > 0);

    const descendantsWidth =
      familyWidths.reduce((sum, width) => sum + width, 0) +
      Math.max(0, familyWidths.length - 1) * FAMILY_BRANCH_GAP;

    const width = Math.max(unitWidth(unit), descendantsWidth);
    widthByUnit.set(unitId, width);
    visiting.delete(unitId);

    return width;
  };

  for (const unit of model.units) calculate(unit.id);

  return widthByUnit;
}

function alignSecondaryParentBranches(
  model: FamilyLayoutModel,
  positions: Map<string, { x: number; y: number }>,
  placementRootByUnit: Map<string, string>,
) {
  let largestShift = 0;
  const desiredOffsets = new Map<string, number[]>();

  for (const unit of model.units) {
    const childPlacementRoot = placementRootByUnit.get(unit.id);
    for (const person of unit.people) {
      const personPosition = positions.get(person.id);

      if (!personPosition) continue;

      for (const familyId of model.parentFamiliesByChild.get(person.id) ?? []) {
        if (familyId === unit.primaryParentFamilyId) continue;

        const parentPositions = (model.membersByFamily.get(familyId) ?? [])
          .map((parentId) => positions.get(parentId))
          .filter(
            (position): position is { x: number; y: number } =>
              position !== undefined,
          );

        const parentUnitId = (model.membersByFamily.get(familyId) ?? [])
          .map((parentId) => model.unitByPerson.get(parentId))
          .find((id): id is string => id !== undefined);

        const parentPlacementRoot = parentUnitId
          ? placementRootByUnit.get(parentUnitId)
          : undefined;

        if (
          !parentPlacementRoot ||
          parentPlacementRoot === childPlacementRoot ||
          parentPositions.length === 0
        ) {
          continue;
        }

        const parentCenter =
          parentPositions.reduce(
            (sum, position) => sum + position.x + PERSON_WIDTH / 2,
            0,
          ) / parentPositions.length;

        const personCenter = personPosition.x + PERSON_WIDTH / 2;
        desiredOffsets.set(parentPlacementRoot, [
          ...(desiredOffsets.get(parentPlacementRoot) ?? []),
          personCenter - parentCenter,
        ]);
      }
    }
  }

  const peopleByPlacementRoot = new Map<string, string[]>();
  for (const unit of model.units) {
    const placementRoot = placementRootByUnit.get(unit.id);

    if (!placementRoot) continue;

    peopleByPlacementRoot.set(placementRoot, [
      ...(peopleByPlacementRoot.get(placementRoot) ?? []),
      ...unit.people.map((person) => person.id),
    ]);
  }

  const canShift = (placementRoot: string, offset: number) => {
    const movingIds = new Set(peopleByPlacementRoot.get(placementRoot) ?? []);

    for (const movingId of movingIds) {
      const moving = positions.get(movingId);

      if (!moving) continue;

      for (const [otherId, other] of positions) {
        if (movingIds.has(otherId) || !model.unitByPerson.has(otherId))
          continue;

        if (Math.abs(moving.y - other.y) > 1) continue;

        const movingLeft = moving.x + offset;
        const movingRight = movingLeft + PERSON_WIDTH;
        const otherLeft = other.x;
        const otherRight = other.x + PERSON_WIDTH;

        if (
          movingRight + PERSON_GAP > otherLeft &&
          movingLeft < otherRight + PERSON_GAP
        ) {
          return false;
        }
      }
    }
    return true;
  };

  for (const [placementRoot, offsets] of [...desiredOffsets].sort(
    ([left], [right]) => left.localeCompare(right),
  )) {
    const desired =
      offsets.reduce((sum, offset) => sum + offset, 0) / offsets.length;

    const movingIds = peopleByPlacementRoot.get(placementRoot) ?? [];
    const movingSet = new Set(movingIds);
    const candidates = new Set<number>([desired, 0]);

    for (const movingId of movingIds) {
      const moving = positions.get(movingId);

      if (!moving) continue;

      for (const [otherId, other] of positions) {
        if (movingSet.has(otherId) || !model.unitByPerson.has(otherId))
          continue;

        if (Math.abs(moving.y - other.y) > 1) continue;

        candidates.add(other.x - PERSON_GAP - PERSON_WIDTH - moving.x);
        candidates.add(other.x + PERSON_WIDTH + PERSON_GAP - moving.x);
      }
    }

    const offset = [...candidates]
      .sort(
        (left, right) =>
          Math.abs(left - desired) - Math.abs(right - desired) || left - right,
      )
      .find((candidate) => canShift(placementRoot, candidate));

    if (offset === undefined || offset === 0) continue;
    largestShift = Math.max(largestShift, Math.abs(offset));

    for (const personId of movingIds) {
      const position = positions.get(personId);

      if (position)
        positions.set(personId, { ...position, x: position.x + offset });
    }
  }

  return largestShift;
}

/**
 * Ребёнок без потомков не должен уезжать далеко из-за большой ветки брата или сестры.
 * Прямых детей нужно держать рядом, а широкую ветку потомков разворачивать уже ниже
 */
function compactLeafChildren(
  model: FamilyLayoutModel,
  positions: Map<string, { x: number; y: number }>,
) {
  const isLeafUnit = (unit: FamilyUnit) =>
    familyIdsForUnit(unit, model).every(
      (familyId) => (model.childUnitsByFamily.get(familyId) ?? []).length === 0,
    );

  const boundsFor = (unit: FamilyUnit) => {
    const memberPositions = unit.people
      .map((person) => positions.get(person.id))
      .filter(
        (position): position is { x: number; y: number } =>
          position !== undefined,
      );

    return {
      minX: Math.min(...memberPositions.map((position) => position.x)),
      maxX: Math.max(
        ...memberPositions.map((position) => position.x + PERSON_WIDTH),
      ),
    };
  };

  const canShift = (unit: FamilyUnit, offset: number) => {
    const movingIds = new Set(unit.people.map((person) => person.id));

    for (const person of unit.people) {
      const moving = positions.get(person.id);

      if (!moving) continue;

      const movingLeft = moving.x + offset;
      const movingRight = movingLeft + PERSON_WIDTH;

      for (const [otherId, other] of positions) {
        if (movingIds.has(otherId) || !model.unitByPerson.has(otherId))
          continue;

        if (Math.abs(moving.y - other.y) > 1) continue;

        if (
          movingRight + PERSON_GAP > other.x &&
          movingLeft < other.x + PERSON_WIDTH + PERSON_GAP
        ) {
          return false;
        }
      }
    }
    return true;
  };

  for (const family of model.families) {
    const childUnits = (model.childUnitsByFamily.get(family.id) ?? [])
      .map((unitId) => model.unitById.get(unitId))
      .filter((unit): unit is FamilyUnit => unit !== undefined);

    if (childUnits.length < 2 || childUnits.every(isLeafUnit)) continue;

    for (const leaf of childUnits.filter(isLeafUnit)) {
      const leafBounds = boundsFor(leaf);
      const siblings = childUnits.filter((unit) => unit.id !== leaf.id);
      const currentGap = Math.min(
        ...siblings.map((sibling) => {
          const siblingBounds = boundsFor(sibling);
          return Math.max(
            0,
            siblingBounds.minX - leafBounds.maxX,
            leafBounds.minX - siblingBounds.maxX,
          );
        }),
      );

      if (currentGap <= SIBLING_GAP) continue;

      const candidates = siblings.flatMap((sibling) => {
        const siblingBounds = boundsFor(sibling);
        return [
          siblingBounds.minX - SIBLING_GAP - leafBounds.maxX,
          siblingBounds.maxX + SIBLING_GAP - leafBounds.minX,
        ];
      });

      const offset = candidates
        .sort((left, right) => Math.abs(left) - Math.abs(right) || left - right)
        .find((candidate) => canShift(leaf, candidate));
      if (offset === undefined) continue;

      for (const person of leaf.people) {
        const position = positions.get(person.id);
        if (position) {
          positions.set(person.id, { ...position, x: position.x + offset });
        }
      }
    }
  }
}

/**
 * После перестановки ветвей дети могут сдвинуться, а родители остаться на старом месте.
 * Поэтому для простой семьи родители повторно размещаются по центру над своими прямыми детьми
 */
function centerSingleFamilyParentsOverChildren(
  model: FamilyLayoutModel,
  positions: Map<string, { x: number; y: number }>,
) {
  const canShift = (unit: FamilyUnit, offset: number) => {
    const movingIds = new Set(unit.people.map((person) => person.id));

    for (const person of unit.people) {
      const moving = positions.get(person.id);

      if (!moving) continue;

      const movingLeft = moving.x + offset;
      const movingRight = movingLeft + PERSON_WIDTH;

      for (const [otherId, other] of positions) {
        if (movingIds.has(otherId) || !model.unitByPerson.has(otherId))
          continue;

        if (Math.abs(moving.y - other.y) > 1) continue;

        if (
          movingRight + PERSON_GAP > other.x &&
          movingLeft < other.x + PERSON_WIDTH + PERSON_GAP
        ) {
          return false;
        }
      }
    }
    return true;
  };

  for (const unit of model.units) {
    const familyIds = familyIdsForUnit(unit, model);

    if (familyIds.length !== 1) continue;

    const childUnits = (model.childUnitsByFamily.get(familyIds[0]) ?? [])
      .map((unitId) => model.unitById.get(unitId))
      .filter((childUnit): childUnit is FamilyUnit => childUnit !== undefined);

    if (childUnits.length === 0) continue;

    const parentPositions = unit.people
      .map((person) => positions.get(person.id))
      .filter(
        (position): position is { x: number; y: number } =>
          position !== undefined,
      );

    const childPositions = childUnits
      .flatMap((childUnit) =>
        childUnit.people.filter((person) =>
          (model.parentFamiliesByChild.get(person.id) ?? []).includes(
            familyIds[0],
          ),
        ),
      )
      .map((person) => positions.get(person.id))
      .filter(
        (position): position is { x: number; y: number } =>
          position !== undefined,
      );

    if (parentPositions.length === 0 || childPositions.length === 0) continue;

    const parentCenter =
      (Math.min(...parentPositions.map((position) => position.x)) +
        Math.max(
          ...parentPositions.map((position) => position.x + PERSON_WIDTH),
        )) /
      2;

    const childCenter =
      (Math.min(...childPositions.map((position) => position.x)) +
        Math.max(
          ...childPositions.map((position) => position.x + PERSON_WIDTH),
        )) /
      2;

    const desiredOffset = childCenter - parentCenter;
    if (Math.abs(desiredOffset) < 1 || !canShift(unit, desiredOffset)) continue;

    for (const person of unit.people) {
      const position = positions.get(person.id);
      if (position) {
        positions.set(person.id, {
          ...position,
          x: position.x + desiredOffset,
        });
      }
    }
  }
}

function compactPlacementRootGaps(
  model: FamilyLayoutModel,
  positions: Map<string, { x: number; y: number }>,
  placementRootByUnit: Map<string, string>,
) {
  const peopleByPlacementRoot = new Map<string, string[]>();

  for (const unit of model.units) {
    const placementRoot = placementRootByUnit.get(unit.id);

    if (!placementRoot) continue;

    peopleByPlacementRoot.set(placementRoot, [
      ...(peopleByPlacementRoot.get(placementRoot) ?? []),
      ...unit.people.map((person) => person.id),
    ]);
  }

  const rootBounds = [...peopleByPlacementRoot].map(
    ([placementRoot, personIds]) => {
      const personPositions = personIds
        .map((personId) => positions.get(personId))
        .filter(
          (position): position is { x: number; y: number } =>
            position !== undefined,
        );

      return {
        placementRoot,
        minX: Math.min(...personPositions.map((position) => position.x)),
        maxX: Math.max(
          ...personPositions.map((position) => position.x + PERSON_WIDTH),
        ),
      };
    },
  );

  rootBounds.sort(
    (left, right) =>
      left.minX - right.minX ||
      left.placementRoot.localeCompare(right.placementRoot),
  );

  if (rootBounds.length < 2) return;

  const clusters: Array<{
    roots: string[];
    minX: number;
    maxX: number;
  }> = [];

  for (const bounds of rootBounds) {
    const previous = clusters.at(-1);

    if (previous && bounds.minX <= previous.maxX + FOREST_GAP) {
      previous.roots.push(bounds.placementRoot);
      previous.maxX = Math.max(previous.maxX, bounds.maxX);
    } else {
      clusters.push({
        roots: [bounds.placementRoot],
        minX: bounds.minX,
        maxX: bounds.maxX,
      });
    }
  }

  let occupiedRight = clusters[0].maxX;

  for (const cluster of clusters.slice(1)) {
    const offset = occupiedRight + FOREST_GAP - cluster.minX;

    if (offset < 0) {
      const roots = new Set(cluster.roots);

      for (const unit of model.units) {
        if (!roots.has(placementRootByUnit.get(unit.id) ?? "")) continue;

        for (const person of unit.people) {
          const position = positions.get(person.id);

          if (position) {
            positions.set(person.id, { ...position, x: position.x + offset });
          }
        }
      }
      cluster.minX += offset;
      cluster.maxX += offset;
    }
    occupiedRight = Math.max(occupiedRight, cluster.maxX);
  }
}

interface LayoutTreeOptions {
  stablePersonOrder?: StablePersonOrder;
  stableAnchor?: {
    id: string;
    position: { x: number; y: number };
  };
}

export async function layoutTree(
  graph: FlowGraph,
  options: LayoutTreeOptions = {},
): Promise<FlowGraph> {
  if (graph.nodes.length === 0) return graph;

  const model = createLayoutModel(graph, options.stablePersonOrder);
  const widthByUnit = calculateBranchWidths(model);
  const positions = new Map<string, { x: number; y: number }>();
  const placedUnits = new Set<string>();
  const placementRootByUnit = new Map<string, string>();

  const placeUnit = (
    unitId: string,
    left: number,
    placementRootId = unitId,
  ) => {
    if (placedUnits.has(unitId)) return;

    const unit = model.unitById.get(unitId);

    if (!unit) return;

    placedUnits.add(unitId);
    placementRootByUnit.set(unitId, placementRootId);

    const width = widthByUnit.get(unitId) ?? unitWidth(unit);
    const center = left + width / 2;
    const ownWidth = unitWidth(unit);
    let personX = center - ownWidth / 2;
    const personY = unit.generation * (PERSON_HEIGHT + LEVEL_GAP);

    for (const person of unit.people) {
      positions.set(person.id, { x: personX, y: personY });
      personX += PERSON_WIDTH + PERSON_GAP;
    }

    const familyBranches = familyIdsForUnit(unit, model)
      .map((familyId) => {
        const children = (model.childUnitsByFamily.get(familyId) ?? []).filter(
          (childId) => !placedUnits.has(childId),
        );

        const branchWidth =
          children.reduce(
            (sum, childId) => sum + (widthByUnit.get(childId) ?? PERSON_WIDTH),
            0,
          ) +
          Math.max(0, children.length - 1) * SIBLING_GAP;

        return { familyId, children, branchWidth };
      })
      .filter((branch) => branch.children.length > 0);

    const branchesWidth =
      familyBranches.reduce((sum, branch) => sum + branch.branchWidth, 0) +
      Math.max(0, familyBranches.length - 1) * FAMILY_BRANCH_GAP;

    let branchX = center - branchesWidth / 2;

    for (const branch of familyBranches) {
      const memberPositions = (model.membersByFamily.get(branch.familyId) ?? [])
        .map((id) => positions.get(id))
        .filter((position): position is { x: number; y: number } =>
          Boolean(position),
        );

      const familyCenterX =
        memberPositions.reduce(
          (sum, position) => sum + position.x + PERSON_WIDTH / 2,
          0,
        ) / memberPositions.length;

      positions.set(branch.familyId, {
        x: familyCenterX - FAMILY_SIZE / 2,
        y: personY + PERSON_HEIGHT / 2 - FAMILY_SIZE / 2,
      });

      let childX = branchX;

      for (const childId of branch.children) {
        placeUnit(childId, childX, placementRootId);
        childX += (widthByUnit.get(childId) ?? PERSON_WIDTH) + SIBLING_GAP;
      }
      branchX += branch.branchWidth + FAMILY_BRANCH_GAP;
    }
  };

  const primaryParentUnits = new Set<string>();

  for (const unit of model.units) {
    if (!unit.primaryParentFamilyId) continue;

    for (const memberId of model.membersByFamily.get(
      unit.primaryParentFamilyId,
    ) ?? []) {
      const parentUnitId = model.unitByPerson.get(memberId);
      if (parentUnitId) primaryParentUnits.add(unit.id);
    }
  }
  const roots = model.units
    .filter((unit) => !primaryParentUnits.has(unit.id))
    .sort((left, right) => {
      const distance = (unit: FamilyUnit) =>
        Math.min(
          ...unit.people.map(
            (person) =>
              model.rootDistance.get(person.id) ?? Number.MAX_SAFE_INTEGER,
          ),
        );

      const byDistance = distance(left) - distance(right);

      return byDistance !== 0
        ? byDistance
        : (model.layoutOrder.get(left.id) ?? 0) -
            (model.layoutOrder.get(right.id) ?? 0) ||
            left.id.localeCompare(right.id);
    });

  let forestX = 0;

  for (const root of roots) {
    placeUnit(root.id, forestX);

    forestX += (widthByUnit.get(root.id) ?? unitWidth(root)) + FOREST_GAP;
  }

  for (const unit of model.units) {
    if (placedUnits.has(unit.id)) continue;

    placeUnit(unit.id, forestX);

    forestX += (widthByUnit.get(unit.id) ?? unitWidth(unit)) + FOREST_GAP;
  }

  // Большую ветвь могут сдвинуть позже, а связанная маленькая ветвь останется на старом месте.
  // Поэтому выравнивание повторяется до 6 раз, пока изменения не прекратятся.
  for (let pass = 0; pass < 6; pass += 1) {
    if (
      alignSecondaryParentBranches(model, positions, placementRootByUnit) < 1
    ) {
      break;
    }
  }

  compactLeafChildren(model, positions);
  compactPlacementRootGaps(model, positions, placementRootByUnit);
  centerSingleFamilyParentsOverChildren(model, positions);

  const partnerFamilyCountByPerson = new Map<string, number>();

  for (const members of model.membersByFamily.values()) {
    if (members.length < 2) continue;

    for (const memberId of members) {
      partnerFamilyCountByPerson.set(
        memberId,
        (partnerFamilyCountByPerson.get(memberId) ?? 0) + 1,
      );
    }
  }

  for (const family of model.families) {
    const familyMemberIds = model.membersByFamily.get(family.id) ?? [];
    const memberEntries = familyMemberIds
      .map((id) => {
        const position = positions.get(id);
        return position ? { id, position } : undefined;
      })
      .filter(
        (
          entry,
        ): entry is { id: string; position: { x: number; y: number } } =>
          Boolean(entry),
      );
    const memberPositions = memberEntries.map((entry) => entry.position);

    let connectionX =
      memberPositions.length > 0
        ? memberPositions.reduce(
            (sum, position) => sum + position.x + PERSON_WIDTH / 2,
            0,
          ) / memberPositions.length
        : 0;

    if (memberEntries.length === 2) {
      const [left, right] = [...memberEntries].sort(
        (first, second) => first.position.x - second.position.x,
      );
      const hasPersonBetween =
        right.position.x - left.position.x > PERSON_WIDTH + PERSON_GAP + 1;

      if (hasPersonBetween) {
        const leftFamilyCount = partnerFamilyCountByPerson.get(left.id) ?? 0;
        const rightFamilyCount = partnerFamilyCountByPerson.get(right.id) ?? 0;

        connectionX =
          rightFamilyCount > leftFamilyCount
            ? left.position.x + PERSON_WIDTH + PERSON_GAP / 2
            : right.position.x - PERSON_GAP / 2;
      }
    }

    const parentY = Math.max(
      0,
      ...memberPositions.map((position) => position.y),
    );

    positions.set(family.id, {
      x: connectionX - FAMILY_SIZE / 2,
      y: parentY + PERSON_HEIGHT / 2 - FAMILY_SIZE / 2,
    });
  }

  const anchorPosition = options.stableAnchor
    ? positions.get(options.stableAnchor.id)
    : undefined;

  if (anchorPosition && options.stableAnchor) {
    const offsetX = options.stableAnchor.position.x - anchorPosition.x;
    const offsetY = options.stableAnchor.position.y - anchorPosition.y;

    for (const [id, position] of positions) {
      positions.set(id, {
        x: position.x + offsetX,
        y: position.y + offsetY,
      });
    }
  }

  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));

  return {
    nodes: graph.nodes.map((node) => ({
      ...node,
      position: positions.get(node.id) ?? { x: 0, y: 0 },
    })) as TreeFlowNode[],
    edges: graph.edges.map((edge) => {
      const source = positions.get(edge.source);
      const target = positions.get(edge.target);
      const sourceIsFamily = nodeById.get(edge.source)?.type === "family";
      const targetNode = nodeById.get(edge.target);
      const partnerFamily = targetNode?.type === "family";
      const partnerMembers = partnerFamily
        ? (model.membersByFamily.get(edge.target) ?? [])
        : [];
      const drawsPartnerLine =
        partnerMembers.length > 1 && edge.source === partnerMembers[0];
      const partnerUnitId = model.unitByPerson.get(edge.source);
      const partnerObstacleIds = partnerUnitId
        ? (model.unitById.get(partnerUnitId)?.people.map((person) => person.id) ??
          [])
        : [];
      return {
        ...edge,
        type: "tree",
        data: {
          ...edge.data,
          treePath:
            partnerFamily && partnerMembers.length > 1
              ? drawsPartnerLine
                ? partnerPath(
                    partnerMembers,
                    positions,
                    partnerObstacleIds,
                  )
                : undefined
              : source && target
                ? orthogonalPath(source, target, sourceIsFamily)
                : undefined,
        },
      };
    }),
  };
}
