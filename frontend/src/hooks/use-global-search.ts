import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface SearchResultItem {
  id: string;
  type: "document" | "category" | "user";
  title: string;
  subtitle: string;
}

export interface SearchResponse {
  documents: SearchResultItem[];
  categories: SearchResultItem[];
  users: SearchResultItem[];
}

export function useGlobalSearch(q: string, type: string, enabled: boolean) {
  return useQuery<SearchResponse>({
    queryKey: ["global-search", q, type],
    queryFn: () =>
      api
        .get<SearchResponse>(`/search?q=${encodeURIComponent(q)}&type=${type}`)
        .then((r) => r.data),
    enabled: enabled && q.trim().length > 0,
    staleTime: 10_000,
  });
}
