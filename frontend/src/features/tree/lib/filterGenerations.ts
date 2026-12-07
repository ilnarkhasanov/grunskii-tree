import type { Relationship, TreeGraph } from "../model/types";

export type GenerationLimit = 1 | 2 | 3 | 4 | null;

interface RelativeConnection {
  personId: string;
  generationChange: number;
}

function addConnection(
  connections: Map<string, RelativeConnection[]>,
  fromId: string,
  connection: RelativeConnection,
) {
  const personConnections = connections.get(fromId) ?? [];
  personConnections.push(connection);
  connections.set(fromId, personConnections);
}

function indexConnections(relationships: Relationship[]) {
  const connections = new Map<string, RelativeConnection[]>();

  for (const relationship of relationships) {
    if (relationship.kind === "partner") {
      addConnection(connections, relationship.person_a_id, {
        personId: relationship.person_b_id,
        generationChange: 0,
      });
      addConnection(connections, relationship.person_b_id, {
        personId: relationship.person_a_id,
        generationChange: 0,
      });
      continue;
    }

    addConnection(connections, relationship.parent_id, {
      personId: relationship.child_id,
      generationChange: 1,
    });
    addConnection(connections, relationship.child_id, {
      personId: relationship.parent_id,
      generationChange: -1,
    });
  }

  return connections;
}

export function filterGenerations(
  graph: TreeGraph,
  generationLimit: GenerationLimit,
): TreeGraph {
  if (generationLimit === null) return graph;

  const rootPersonId = graph.tree.root_person_id;
  if (!graph.people.some((person) => person.id === rootPersonId)) return graph;

  const connections = indexConnections(graph.relationships);
  const generationByPerson = new Map([[rootPersonId, 0]]);
  const queue = [rootPersonId];

  for (let index = 0; index < queue.length; index += 1) {
    const personId = queue[index];
    const generation = generationByPerson.get(personId) ?? 0;

    for (const connection of connections.get(personId) ?? []) {
      const nextGeneration = generation + connection.generationChange;
      if (
        Math.abs(nextGeneration) > generationLimit ||
        generationByPerson.has(connection.personId)
      ) {
        continue;
      }

      generationByPerson.set(connection.personId, nextGeneration);
      queue.push(connection.personId);
    }
  }

  const visiblePersonIds = new Set(generationByPerson.keys());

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
