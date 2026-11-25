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
import {
  getLocalProduct,
  readLocalHistory,
  readLocalWatchlist,
} from '../services/localWatchlist';
import { useFiltersStore } from '../store/filtersStore';

export const queryKeys = {
  watchlist: (filters: { belowInitial?: boolean; targetHit?: boolean }) =>
    ['watchlist', filters] as const,
  deals: ['deals'] as const,
  product: (id: string) => ['product', id] as const,
};

function syncListsFromLocal(qc: ReturnType<typeof useQueryClient>): void {
  const all = readLocalWatchlist();
  qc.setQueryData(queryKeys.deals, all.filter(
    (p) => p.currentPrice.amount < p.initialPrice.amount,
  ));
  void qc.invalidateQueries({ queryKey: ['watchlist'] });
}

export function useWatchlistQuery() {
  const active = useFiltersStore((s) => s.active);
  const filters = {
    belowInitial: active.includes('belowInitial') || undefined,
    targetHit: active.includes('targetHit') || undefined,
  };
  return useQuery({
    queryKey: queryKeys.watchlist(filters),
    queryFn: () => apiClient.getWatchlist(filters),
    // Instant paint from MMKV; still refetches (sync) for filter correctness.
    initialData: () => {
      let items = readLocalWatchlist();
      if (filters.belowInitial) {
        items = items.filter(
          (p) => p.currentPrice.amount < p.initialPrice.amount,
        );
      }
      if (filters.targetHit) {
        items = items.filter(
          (p) =>
            p.targetPrice != null &&
            p.currentPrice.amount <= p.targetPrice.amount,
        );
      }
      return items;
    },
  });
}

export function useDealsQuery() {
  return useQuery({
    queryKey: queryKeys.deals,
    queryFn: () => apiClient.getDeals(),
    initialData: () =>
      readLocalWatchlist().filter(
        (p) => p.currentPrice.amount < p.initialPrice.amount,
      ),
  });
}

export function useProductDetailQuery(id: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: queryKeys.product(id),
    queryFn: () => apiClient.getProductDetail(id),
    enabled: Boolean(id),
    staleTime: 30_000,
    placeholderData: (): ProductDetailResponse | undefined => {
      const cached = qc.getQueryData<ProductDetailResponse>(
        queryKeys.product(id),
      );
      if (cached) return cached;
      const product = getLocalProduct(id);
      if (!product) return undefined;
      return {
        product,
        insight: mockDealInsight(product),
        history: readLocalHistory(id),
      };
    },
  });
}

export function useAddProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AddProductByUrlRequest) => apiClient.addByUrl(body),
    onSuccess: () => {
      syncListsFromLocal(qc);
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
        if (!old || typeof old !== 'object') {
          return {
            product,
            insight: mockDealInsight(product),
            history: readLocalHistory(productId),
          };
        }
        return { ...(old as object), product };
      });
      syncListsFromLocal(qc);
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
        if (!old || typeof old !== 'object') {
          return {
            product,
            insight: mockDealInsight(product),
            history: readLocalHistory(productId),
          };
        }
        return { ...(old as object), product };
      });
      syncListsFromLocal(qc);
    },
  });
}

export function useRemoveProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) => apiClient.removeFromWatchlist(productId),
    onMutate: async (productId) => {
      await qc.cancelQueries({ queryKey: ['watchlist'] });
      await qc.cancelQueries({ queryKey: queryKeys.deals });
      qc.setQueriesData<TrackedProduct[]>({ queryKey: ['watchlist'] }, (old) =>
        old?.filter((p) => p.id !== productId),
      );
      qc.setQueryData<TrackedProduct[]>(queryKeys.deals, (old) =>
        old?.filter((p) => p.id !== productId),
      );
      qc.removeQueries({ queryKey: queryKeys.product(productId) });
    },
    onSuccess: () => {
      syncListsFromLocal(qc);
    },
    onError: () => {
      syncListsFromLocal(qc);
    },
  });
}
