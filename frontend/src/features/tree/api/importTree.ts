import { apiConfig } from "../../../api/config";
import { ApiError } from "../../../api/http";
import type { Tree } from "../model/types";

interface ImportWarning {
  code: string;
  message: string;
  record_id: string | null;
}

export interface GedcomImportResult {
  tree: Tree;
  people_count: number;
  relationships_count: number;
  warnings: ImportWarning[];
}

export async function importTree(
  file: File,
  signal?: AbortSignal,
): Promise<GedcomImportResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${apiConfig.baseUrl}/trees/import`, {
    method: "POST",
    body: formData,
    signal,
  });

  if (!response.ok) {
    let message = `Импорт завершился с ошибкой ${response.status}`;

    try {
      const body = (await response.json()) as { error?: { message?: string } };
      message = body.error?.message ?? message;
    } catch {
      // Ответ сервера может быть пустым или иметь формат, отличный от JSON.
    }

    throw new ApiError(response.status, message);
  }

  return response.json() as Promise<GedcomImportResult>;
}
