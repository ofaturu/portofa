export function useApiBase(): string {
  const config = useRuntimeConfig();
  return import.meta.server ? config.apiInternalBase : config.public.apiBase;
}
