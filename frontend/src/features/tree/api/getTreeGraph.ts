import { apiConfig } from "../../../api/config";
import { getJson } from "../../../api/http";
import type { TreeGraph } from "../model/types";

export async function getTreeGraph(
  treeId: string,
  signal?: AbortSignal,
): Promise<TreeGraph> {
  return getJson<TreeGraph>(
    `${apiConfig.baseUrl}/trees/${encodeURIComponent(treeId)}/graph`,
    signal,
  );
}
