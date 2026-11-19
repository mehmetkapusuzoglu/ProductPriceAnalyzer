import type {
  FetchedPrice,
  ProductRef,
  ResolveInput,
  ResolvedProduct,
  SourceId,
} from '@ppa/shared';

/**
 * Isolates each Turkish marketplace behind a swappable API-or-scrape implementation.
 * Production selectors / official affiliate APIs plug in here without changing workers.
 */
export interface SourceAdapter {
  readonly sourceId: SourceId;
  canHandle(url: string): boolean;
  resolveProduct(input: ResolveInput): Promise<ResolvedProduct>;
  fetchPrice(ref: ProductRef): Promise<FetchedPrice>;
}
