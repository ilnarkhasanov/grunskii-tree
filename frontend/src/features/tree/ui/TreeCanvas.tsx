import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Center, Text } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  type Edge,
  type NodeMouseHandler,
  type ReactFlowInstance,
} from "@xyflow/react";

import { LoadingState } from "../../../shared/ui/LoadingState";
import {
  adaptTreeGraph,
  type FlowGraph,
  type TreeFlowNode,
} from "../lib/adaptTreeGraph";
import { layoutTree } from "../lib/layoutTree";
import { filterCollapsedBranches } from "../lib/filterCollapsedBranches";
import {
  filterGenerations,
  type GenerationLimit,
} from "../lib/filterGenerations";
import { createStablePersonOrder } from "../lib/treeLayoutModel";
import type { Person, TreeGraph } from "../model/types";
import { CanvasControls } from "./CanvasControls";
import { FamilyNode } from "./FamilyNode";
import { PersonNode } from "./PersonNode";
import { TreeEdge } from "./TreeEdge";

const nodeTypes = {
  person: PersonNode,
  family: FamilyNode,
};

const edgeTypes = {
  tree: TreeEdge,
};

const viewportAnimation = {
  duration: 450,
  interpolate: "smooth" as const,
};

interface TreeCanvasProps {
  graph: TreeGraph;
  onPersonSelect: (person: Person) => void;
}

export function TreeCanvas({ graph, onPersonSelect }: TreeCanvasProps) {
  const [selectedPersonId, setSelectedPersonId] = useState(
    graph.tree.session_person_id,
  );
  const layoutFocusPersonId = selectedPersonId;
  const [collapsedPersonIds, setCollapsedPersonIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [generationLimit, setGenerationLimit] = useState<GenerationLimit>(3);

  const generationFilteredGraph = useMemo(
    () => filterGenerations(graph, generationLimit, selectedPersonId),
    [generationLimit, graph, selectedPersonId],
  );

  const visibleGraph = useMemo(
    () => filterCollapsedBranches(generationFilteredGraph, collapsedPersonIds),
    [collapsedPersonIds, generationFilteredGraph],
  );

  const fullAdaptedGraph = useMemo(
    () => adaptTreeGraph(graph, layoutFocusPersonId),
    [graph, layoutFocusPersonId],
  );

  const stablePersonOrder = useMemo(
    () => createStablePersonOrder(fullAdaptedGraph),
    [fullAdaptedGraph],
  );

  const parentIds = useMemo(
    () =>
      new Set(
        graph.relationships
          .filter((relationship) => relationship.kind === "parent_child")
          .map((relationship) => relationship.parent_id),
      ),
    [graph.relationships],
  );

  const adaptedGraph = useMemo(
    () => adaptTreeGraph(visibleGraph, layoutFocusPersonId),
    [layoutFocusPersonId, visibleGraph],
  );

  const [flowGraph, setFlowGraph] = useState<FlowGraph | null>(null);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const previousPositions = useRef(new Map<string, { x: number; y: number }>());
  const pendingStableAnchorId = useRef<string | null>(null);
  const pendingCameraFocusId = useRef<string | null>(null);
  const flowInstance = useRef<ReactFlowInstance<TreeFlowNode, Edge> | null>(
    null,
  );

  useEffect(() => {
    setSelectedPersonId(graph.tree.session_person_id);
    setCollapsedPersonIds(new Set());
    previousPositions.current.clear();
  }, [graph.tree.id, graph.tree.session_person_id]);

  const selectLayoutPerson = useCallback((personId: string) => {
    pendingStableAnchorId.current = personId;
    pendingCameraFocusId.current = personId;
    setSelectedPersonId(personId);
  }, []);

  const toggleDescendants = useCallback((personId: string) => {
    pendingStableAnchorId.current = personId;
    setCollapsedPersonIds((current) => {
      const next = new Set(current);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }, []);

  const changeGenerationLimit = useCallback(
    (limit: GenerationLimit) => {
      pendingStableAnchorId.current = selectedPersonId;
      setGenerationLimit(limit);
    },
    [selectedPersonId],
  );

  const relationshipHighlight = useMemo(() => {
    const originalEdges = flowGraph?.edges ?? [];
    if (!flowGraph || !selectedPersonId) {
      return { edges: originalEdges, personIds: new Set<string>() };
    }

    const parentFamilyIds = new Set(
      originalEdges
        .filter(
          (edge) =>
            edge.target === selectedPersonId &&
            edge.source.startsWith("family:"),
        )
        .map((edge) => edge.source),
    );

    const childFamilyIds = new Set(
      originalEdges
        .filter(
          (edge) =>
            edge.source === selectedPersonId &&
            edge.target.startsWith("family:") &&
            originalEdges.some(
              (candidate) =>
                candidate.source === edge.target &&
                !candidate.target.startsWith("family:"),
            ),
        )
        .map((edge) => edge.target),
    );

    const personIds = new Set<string>();

    const edges = originalEdges.map((edge) => {
      const connectsToParents =
        (parentFamilyIds.has(edge.target) &&
          edge.source !== selectedPersonId) ||
        (parentFamilyIds.has(edge.source) && edge.target === selectedPersonId);
      const connectsToChildren =
        childFamilyIds.has(edge.target) || childFamilyIds.has(edge.source);
      if (!connectsToParents && !connectsToChildren) return edge;

      if (
        !edge.source.startsWith("family:") &&
        edge.source !== selectedPersonId
      ) {
        personIds.add(edge.source);
      }
      if (
        !edge.target.startsWith("family:") &&
        edge.target !== selectedPersonId
      ) {
        personIds.add(edge.target);
      }

      return {
        ...edge,
        style: {
          ...edge.style,
          stroke: "#806579",
          strokeWidth: 3.5,
        },
      };
    });

    return {
      // Подсвеченные линии рисуются после обычных, но остаются в общем слое
      // рёбер под карточками людей.
      edges: edges.sort((left, right) => {
        const isHighlighted = (edge: Edge) => edge.style?.stroke === "#806579";
        return Number(isHighlighted(left)) - Number(isHighlighted(right));
      }),
      personIds,
    };
  }, [flowGraph, selectedPersonId]);

  useEffect(() => {
    let active = true;
    setLayoutError(null);

    const stableAnchorId = pendingStableAnchorId.current ?? layoutFocusPersonId;
    const stablePosition = previousPositions.current.get(stableAnchorId);
    layoutTree(adaptedGraph, {
      stablePersonOrder,
      stableAnchor: stablePosition
        ? { id: stableAnchorId, position: stablePosition }
        : undefined,
    })
      .then((result) => {
        if (active) {
          previousPositions.current = new Map(
            result.nodes.map((node) => [node.id, node.position]),
          );
          if (pendingStableAnchorId.current === stableAnchorId) {
            pendingStableAnchorId.current = null;
          }
          setFlowGraph(result);
          const cameraFocusId = pendingCameraFocusId.current;
          const focusNode = cameraFocusId
            ? result.nodes.find((node) => node.id === cameraFocusId)
            : undefined;

          if (focusNode && flowInstance.current) {
            pendingCameraFocusId.current = null;
            requestAnimationFrame(() => {
              const instance = flowInstance.current;
              if (!instance) return;

              instance.setCenter(
                focusNode.position.x + 140,
                focusNode.position.y + 64,
                { ...viewportAnimation, zoom: instance.getZoom() },
              );
            });
          }
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLayoutError(
            error instanceof Error
              ? error.message
              : "Неизвестная ошибка раскладки",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [adaptedGraph, layoutFocusPersonId, stablePersonOrder]);

  const displayedNodes = useMemo<TreeFlowNode[]>(
    () =>
      (flowGraph?.nodes.map((node) =>
        node.type === "person"
          ? {
              ...node,
              selected: node.id === selectedPersonId,
              // Подсвеченные линии родства должны отображаться сверху обычных линий,
              // но не должны проходить поверх карточек людей
              zIndex: 20,
              data: {
                ...node.data,
                isRelationshipHighlighted: relationshipHighlight.personIds.has(
                  node.id,
                ),
                hasChildren: parentIds.has(node.id),
                descendantsCollapsed: collapsedPersonIds.has(node.id),
                onToggleDescendants: toggleDescendants,
                onOpenDetails: onPersonSelect,
              },
            }
          : node,
      ) ?? []) as TreeFlowNode[],
    [
      collapsedPersonIds,
      flowGraph,
      onPersonSelect,
      parentIds,
      relationshipHighlight.personIds,
      selectedPersonId,
      toggleDescendants,
    ],
  );

  const handleNodeClick: NodeMouseHandler<TreeFlowNode> = (_event, node) => {
    if (node.type === "person") {
      selectLayoutPerson(node.id);
    }
  };

  const displayedEdges = relationshipHighlight.edges;

  const focusInitialPerson = (
    instance: ReactFlowInstance<TreeFlowNode, Edge>,
  ) => {
    flowInstance.current = instance;
    const sessionNode = flowGraph?.nodes.find(
      (node) => node.id === graph.tree.session_person_id,
    );

    if (!sessionNode) {
      instance.fitView({ padding: 0.18 });
      return;
    }

    instance.setCenter(
      sessionNode.position.x + 140,
      sessionNode.position.y + 64,
      { zoom: 1 },
    );
  };

  if (layoutError) {
    return (
      <Center h="100%" p="md">
        <Alert
          color="red"
          icon={<IconAlertCircle size={20} />}
          title="Не удалось расположить дерево"
        >
          <Text size="sm">{layoutError}</Text>
        </Alert>
      </Center>
    );
  }

  if (!flowGraph) return <LoadingState label="Располагаем членов семьи…" />;

  return (
    <Box h="100%" style={{ backgroundColor: "#f8f6ef" }}>
      <ReactFlow
        nodes={displayedNodes}
        edges={displayedEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={handleNodeClick}
        onInit={focusInitialPerson}
        nodesDraggable={false}
        nodesConnectable={false}
        edgesFocusable={false}
        onlyRenderVisibleElements
        minZoom={0.05}
        maxZoom={2}
        style={{ backgroundColor: "#f8f6ef" }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          color="#d9d4c6"
          bgColor="#f8f6ef"
        />
        <CanvasControls
          sessionPersonId={graph.tree.session_person_id}
          sessionPersonName={
            graph.people.find(
              (person) => person.id === graph.tree.session_person_id,
            )?.first_name || "Я"
          }
          generationLimit={generationLimit}
          onGenerationLimitChange={changeGenerationLimit}
          onFocusSessionPerson={() =>
            selectLayoutPerson(graph.tree.session_person_id)
          }
        />
      </ReactFlow>
    </Box>
  );
}
