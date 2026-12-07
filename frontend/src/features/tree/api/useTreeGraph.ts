import { useQuery } from "@tanstack/react-query";

import { getTreeGraph } from "./getTreeGraph";

export const treeGraphKey = (treeId: string) =>
  ["trees", treeId, "graph"] as const;

export function useTreeGraph(treeId: string | undefined) {
  return useQuery({
    queryKey: treeGraphKey(treeId ?? ""),
    queryFn: ({ signal }) => getTreeGraph(treeId!, signal),
    enabled: Boolean(treeId),
    staleTime: 5 * 60 * 1000,
  });
}
