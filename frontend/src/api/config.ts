export const apiConfig = {
  baseUrl: import.meta.env.VITE_API_URL ?? "/api",
  defaultTreeId:
    import.meta.env.VITE_DEFAULT_TREE_ID ??
    "00000000-0000-4000-8000-000000000001",
};
