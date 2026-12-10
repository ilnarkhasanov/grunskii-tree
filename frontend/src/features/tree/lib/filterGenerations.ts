import type { Relationship, TreeGraph } from "../model/types";

export type GenerationLimit = 2 | 3 | 4 | null;

function addConnection(
  connections: Map<string, Set<string>>,
  fromId: string,
  toId: string,
) {
  const personConnections = connections.get(fromId) ?? new Set<string>();
  personConnections.add(toId);
  connections.set(fromId, personConnections);
}

function indexConnections(relationships: Relationship[]) {
  const parentsByChild = new Map<string, Set<string>>();
  const childrenByParent = new Map<string, Set<string>>();
  const partnersByPerson = new Map<string, Set<string>>();

  for (const relationship of relationships) {
    if (relationship.kind === "partner") {
      addConnection(
        partnersByPerson,
        relationship.person_a_id,
        relationship.person_b_id,
      );
      addConnection(
        partnersByPerson,
        relationship.person_b_id,
        relationship.person_a_id,
      );
      continue;
    }

    addConnection(
      parentsByChild,
      relationship.child_id,
      relationship.parent_id,
    );
    addConnection(
      childrenByParent,
      relationship.parent_id,
      relationship.child_id,
    );
  }

  return { parentsByChild, childrenByParent, partnersByPerson };
}

function haveSameMembers(left: ReadonlySet<string>, right: ReadonlySet<string>) {
  return (
    left.size === right.size && [...left].every((personId) => right.has(personId))
  );
}

export function filterGenerations(
  graph: TreeGraph,
  generationLimit: GenerationLimit,
  focusPersonId = graph.tree.session_person_id,
): TreeGraph {
  if (!graph.people.some((person) => person.id === focusPersonId)) return graph;

  const { parentsByChild, childrenByParent, partnersByPerson } =
    indexConnections(graph.relationships);
  const visiblePersonIds = new Set([focusPersonId]);

  // Верхний фильтр считает только поколения предков выбранного человека.
  // Супруги не становятся точкой обхода вверх, иначе к выбранной ветви
  // примешивались бы их собственные предки.
  const ancestorQueue = [{ personId: focusPersonId, generation: 0 }];

  for (let index = 0; index < ancestorQueue.length; index += 1) {
    const { personId, generation } = ancestorQueue[index];
    if (generationLimit !== null && generation >= generationLimit) continue;

    for (const parentId of parentsByChild.get(personId) ?? []) {
      if (visiblePersonIds.has(parentId)) continue;
      visiblePersonIds.add(parentId);
      ancestorQueue.push({ personId: parentId, generation: generation + 1 });
    }
  }

  // Родительская семья показывается целиком, но только в рамках той же пары
  // родителей. Дети одного из родителей от другого брака — отдельная ветвь.
  const siblingIds = new Set<string>();
  const focusParentIds = parentsByChild.get(focusPersonId) ?? new Set<string>();

  for (const parentId of focusParentIds) {
    for (const childId of childrenByParent.get(parentId) ?? []) {
      const childParentIds = parentsByChild.get(childId) ?? new Set<string>();
      if (
        childId !== focusPersonId &&
        haveSameMembers(focusParentIds, childParentIds)
      ) {
        siblingIds.add(childId);
      }
    }
  }

  for (const siblingId of siblingIds) visiblePersonIds.add(siblingId);

  // Потомки выбранного человека и его братьев/сестёр управляются отдельно
  // сворачиванием ветвей, поэтому верхнее ограничение их не обрезает.
  const descendantQueue = [focusPersonId, ...siblingIds];
  const descendantBranchIds = new Set(descendantQueue);

  for (let index = 0; index < descendantQueue.length; index += 1) {
    for (const childId of childrenByParent.get(descendantQueue[index]) ?? []) {
      if (visiblePersonIds.has(childId)) continue;
      visiblePersonIds.add(childId);
      descendantBranchIds.add(childId);
      descendantQueue.push(childId);
    }
  }

  // Показываем супругов в нисходящей ветви выбранного человека, но не всех
  // супругов его предков. Нужные пары предков уже попали сюда как родители.
  for (const personId of descendantBranchIds) {
    for (const partnerId of partnersByPerson.get(personId) ?? []) {
      visiblePersonIds.add(partnerId);
    }
  }

  return {
    ...graph,
    people: graph.people.filter((person) => visiblePersonIds.has(person.id)),
    relationships: graph.relationships.filter((relationship) =>
      relationship.kind === "partner"
        ? visiblePersonIds.has(relationship.person_a_id) &&
          visiblePersonIds.has(relationship.person_b_id)
        : visiblePersonIds.has(relationship.parent_id) &&
          visiblePersonIds.has(relationship.child_id),
    ),
  };
}
