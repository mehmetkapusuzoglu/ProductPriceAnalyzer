import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AddProductByUrlRequest, Money, CheckInterval } from '@ppa/shared';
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

export function useProductDetailQuery(id: string) {
  return useQuery({
    queryKey: queryKeys.product(id),
    queryFn: () => apiClient.getProductDetail(id),
    enabled: Boolean(id),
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
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.product(productId) });
      void qc.invalidateQueries({ queryKey: ['watchlist'] });
    },
  });
}

export function useUpdateIntervalMutation(productId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (checkInterval: CheckInterval) =>
      apiClient.updateInterval(productId, checkInterval),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.product(productId) });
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
