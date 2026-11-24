import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mockDealInsight,
  type AddProductByUrlRequest,
  type Money,
  type CheckInterval,
  type ProductDetailResponse,
  type TrackedProduct,
} from '@ppa/shared';
import { apiClient } from '../services/apiClient';
import { useFiltersStore } from '../store/filtersStore';

export const queryKeys = {
  watchlist: (filters: { belowInitial?: boolean; targetHit?: boolean }) =>
    ['watchlist', filters] as const,
  deals: ['deals'] as const,
  product: (id: string) => ['product', id] as const,
};

export function useWatchlistQuery() {
  const active = useFiltersStore((s) => s.active);
  const filters = {
    belowInitial: active.includes('belowInitial') || undefined,
    targetHit: active.includes('targetHit') || undefined,
  };
  return useQuery({
    queryKey: queryKeys.watchlist(filters),
    queryFn: () => apiClient.getWatchlist(filters),
  });
}

export function useDealsQuery() {
  return useQuery({
    queryKey: queryKeys.deals,
    queryFn: () => apiClient.getDeals(),
  });
}

function findCachedProduct(
  qc: ReturnType<typeof useQueryClient>,
  id: string,
): TrackedProduct | undefined {
  const lists = qc.getQueriesData<TrackedProduct[]>({ queryKey: ['watchlist'] });
  for (const [, list] of lists) {
    const hit = list?.find((p) => p.id === id);
    if (hit) return hit;
  }
  const deals = qc.getQueryData<TrackedProduct[]>(queryKeys.deals);
  return deals?.find((p) => p.id === id);
}

export function useProductDetailQuery(id: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: queryKeys.product(id),
    queryFn: () => apiClient.getProductDetail(id),
    enabled: Boolean(id),
    staleTime: 30_000,
    placeholderData: (): ProductDetailResponse | undefined => {
      const cached = qc.getQueryData<ProductDetailResponse>(queryKeys.product(id));
      if (cached) return cached;
      const product = findCachedProduct(qc, id);
      if (!product) return undefined;
      return {
        product,
        insight: mockDealInsight(product),
        history: [],
      };
    },
  });
}

export function useAddProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AddProductByUrlRequest) => apiClient.addByUrl(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['watchlist'] });
      void qc.invalidateQueries({ queryKey: queryKeys.deals });
    },
  });
}

export function useUpdateTargetMutation(productId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (targetPrice: Money | null) =>
      apiClient.updateTarget(productId, targetPrice),
    onMutate: async (targetPrice) => {
      await qc.cancelQueries({ queryKey: queryKeys.product(productId) });
      const prev = qc.getQueryData(queryKeys.product(productId));
      qc.setQueryData(queryKeys.product(productId), (old: unknown) => {
        if (!old || typeof old !== 'object' || !('product' in old)) return old;
        const detail = old as { product: { targetPrice?: Money } };
        return {
          ...detail,
          product: {
            ...detail.product,
            targetPrice: targetPrice ?? undefined,
          },
        };
      });
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKeys.product(productId), ctx.prev);
    },
    onSuccess: (product) => {
      qc.setQueryData(queryKeys.product(productId), (old: unknown) => {
        if (!old || typeof old !== 'object') return { product, insight: null, history: [] };
        return { ...(old as object), product };
      });
      void qc.invalidateQueries({ queryKey: ['watchlist'] });
    },
  });
}

export function useUpdateIntervalMutation(productId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (checkInterval: CheckInterval) =>
      apiClient.updateInterval(productId, checkInterval),
    onMutate: async (checkInterval) => {
      await qc.cancelQueries({ queryKey: queryKeys.product(productId) });
      const prev = qc.getQueryData(queryKeys.product(productId));
      qc.setQueryData(queryKeys.product(productId), (old: unknown) => {
        if (!old || typeof old !== 'object' || !('product' in old)) return old;
        const detail = old as { product: { checkInterval: CheckInterval } };
        return {
          ...detail,
          product: {
            ...detail.product,
            checkInterval,
          },
        };
      });
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKeys.product(productId), ctx.prev);
    },
    onSuccess: (product) => {
      qc.setQueryData(queryKeys.product(productId), (old: unknown) => {
        if (!old || typeof old !== 'object') return { product, insight: null, history: [] };
        return { ...(old as object), product };
      });
      void qc.invalidateQueries({ queryKey: ['watchlist'] });
    },
  });
}

export function useRemoveProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) => apiClient.removeFromWatchlist(productId),
    onSuccess: (_data, productId) => {
      void qc.invalidateQueries({ queryKey: ['watchlist'] });
      void qc.invalidateQueries({ queryKey: queryKeys.deals });
      void qc.removeQueries({ queryKey: queryKeys.product(productId) });
    },
  });
}
