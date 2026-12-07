import { BaseEdge, type EdgeProps } from "@xyflow/react";

export function TreeEdge({ id, data, style, markerEnd }: EdgeProps) {
  const path = (data as { treePath?: string } | undefined)?.treePath;
  if (!path) return null;

  return (
    <BaseEdge
      id={id}
      path={path}
      markerEnd={markerEnd}
      style={{ ...style, strokeLinecap: "round", strokeLinejoin: "round" }}
    />
  );
}
