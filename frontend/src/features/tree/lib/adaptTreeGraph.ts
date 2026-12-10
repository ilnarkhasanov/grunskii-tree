import type { Edge, Node } from "@xyflow/react";

import type { Person, TreeGraph } from "../model/types";
import { getFullName, getInitials, getLifeYears } from "./personFormat";

export type PersonNodeData = {
  person: Person;
  fullName: string;
  initials: string;
  lifeYears: string;
  isSessionPerson: boolean;
  isLayoutFocus: boolean;
  isRelationshipHighlighted?: boolean;
  hasChildren: boolean;
  descendantsCollapsed?: boolean;
  onToggleDescendants?: (personId: string) => void;
  onOpenDetails?: (person: Person) => void;
} & Record<string, unknown>;

export type FamilyNodeData = {
  familyId: string;
  hasChildren: boolean;
} & Record<string, unknown>;

export type PersonFlowNode = Node<PersonNodeData, "person">;
export type FamilyFlowNode = Node<FamilyNodeData, "family">;
export type TreeFlowNode = PersonFlowNode | FamilyFlowNode;

export interface FlowGraph {
  nodes: TreeFlowNode[];
  edges: Edge[];
}

const familyIdFor = (personIds: string[]) =>
  `family:${[...personIds].sort().join(":")}`;

export function adaptTreeGraph(
  graph: TreeGraph,
  layoutFocusPersonId = graph.tree.session_person_id,
): FlowGraph {
  const parentIds = new Set(
    graph.relationships
      .filter((relationship) => relationship.kind === "parent_child")
      .map((relationship) => relationship.parent_id),
  );

  const nodes: TreeFlowNode[] = graph.people.map((person) => ({
    id: person.id,
    type: "person",
    position: { x: 0, y: 0 },
    data: {
      person,
      fullName: getFullName(person),
      initials: getInitials(person),
      lifeYears: getLifeYears(person),
      isSessionPerson: person.id === graph.tree.session_person_id,
      isLayoutFocus: person.id === layoutFocusPersonId,
      hasChildren: parentIds.has(person.id),
    },
  }));

  const peopleIds = new Set(graph.people.map((person) => person.id));
  const familyMembers = new Map<string, string[]>();
  const partnerFamilyByPair = new Map<string, string>();
  const parentsByChild = new Map<string, Set<string>>();
  const parentagesByChild = new Map<string, Set<string>>();
  const partnershipByFamily = new Map<string, string>();

  for (const relationship of graph.relationships) {
    if (relationship.kind === "partner") {
      if (
        !peopleIds.has(relationship.person_a_id) ||
        !peopleIds.has(relationship.person_b_id)
      ) {
        continue;
      }

      const members = [
        relationship.person_a_id,
        relationship.person_b_id,
      ].sort();

      const familyId = familyIdFor(members);
      familyMembers.set(familyId, members);
      partnerFamilyByPair.set(members.join(":"), familyId);
      partnershipByFamily.set(familyId, relationship.partnership);

      continue;
    }

    if (
      !peopleIds.has(relationship.parent_id) ||
      !peopleIds.has(relationship.child_id)
    ) {
      continue;
    }

    const parents =
      parentsByChild.get(relationship.child_id) ?? new Set<string>();
    parents.add(relationship.parent_id);
    parentsByChild.set(relationship.child_id, parents);

    const parentages =
      parentagesByChild.get(relationship.child_id) ?? new Set<string>();
    parentages.add(relationship.parentage);
    parentagesByChild.set(relationship.child_id, parentages);
  }

  const childFamily = new Map<string, string>();

  for (const [childId, parentSet] of parentsByChild) {
    const parents = [...parentSet].sort();
    const partnerFamily = partnerFamilyByPair.get(parents.join(":"));
    const familyId = partnerFamily ?? familyIdFor(parents);

    familyMembers.set(familyId, parents);
    childFamily.set(childId, familyId);
  }

  for (const familyId of familyMembers.keys()) {
    nodes.push({
      id: familyId,
      type: "family",
      position: { x: 0, y: 0 },
      data: {
        familyId,
        hasChildren: [...childFamily.values()].includes(familyId),
      },
    });
  }

  const edges: Edge[] = [];
  const edgeIds = new Set<string>();

  const addEdge = (
    source: string,
    target: string,
    kind: "parent" | "child",
    metadata?: Record<string, unknown>,
  ) => {
    const id = `${kind}:${source}:${target}`;

    if (edgeIds.has(id)) return;
    edgeIds.add(id);
    edges.push({
      id,
      source,
      target,
      type: "smoothstep",
      selectable: false,
      data: metadata,
      style: {
        stroke: kind === "parent" ? "#c98b62" : "#8fa68e",
        strokeWidth: 2.5,
        strokeDasharray:
          kind === "child" && metadata?.isNonBiological === true
            ? "9 7"
            : undefined,
      },
    });
  };

  for (const [familyId, members] of familyMembers) {
    for (const memberId of members) {
      addEdge(memberId, familyId, "parent", {
        relationshipKind: "partner",
        partnership: partnershipByFamily.get(familyId) ?? "unknown",
      });
    }
  }

  for (const [childId, familyId] of childFamily) {
    const parentages = [...(parentagesByChild.get(childId) ?? ["unknown"])];
    addEdge(familyId, childId, "child", {
      relationshipKind: "parent_child",
      parentages,
      isNonBiological: parentages.some((parentage) =>
        ["adoptive", "foster"].includes(parentage),
      ),
    });
  }

  return { nodes, edges };
}
