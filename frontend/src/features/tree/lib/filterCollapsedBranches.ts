import type { TreeGraph } from "../model/types";

export function filterCollapsedBranches(
  graph: TreeGraph,
  collapsedPersonIds: ReadonlySet<string>,
): TreeGraph {
  if (collapsedPersonIds.size === 0) return graph;

  const childrenByParent = new Map<string, Set<string>>();

  for (const relationship of graph.relationships) {
    if (relationship.kind !== "parent_child") continue;

    const children =
      childrenByParent.get(relationship.parent_id) ?? new Set<string>();
    children.add(relationship.child_id);
    childrenByParent.set(relationship.parent_id, children);
  }

  const hidden = new Set<string>();
  const queue = [...collapsedPersonIds];

  for (let index = 0; index < queue.length; index += 1) {
    for (const childId of childrenByParent.get(queue[index]) ?? []) {
      if (hidden.has(childId) || collapsedPersonIds.has(childId)) continue;
      hidden.add(childId);
      queue.push(childId);
    }
  }

  return {
    ...graph,
    people: graph.people.filter((person) => !hidden.has(person.id)),
    relationships: graph.relationships.filter((relationship) =>
      relationship.kind === "partner"
        ? !hidden.has(relationship.person_a_id) &&
          !hidden.has(relationship.person_b_id)
        : !hidden.has(relationship.parent_id) &&
          !hidden.has(relationship.child_id),
    ),
  };
}
