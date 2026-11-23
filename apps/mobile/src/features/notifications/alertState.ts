import { mmkvGetJson, mmkvSetJson } from '../../services/mmkv';

const KEY = 'alerts.state.v1';

export type ProductAlertFlags = {
  /** True after TARGET_HIT notified; cleared when price rises above target. */
  targetLatched?: boolean;
  /** True after BELOW_INITIAL notified; cleared when price returns to/above initial. */
  belowInitialLatched?: boolean;
};

export type AlertStateMap = Record<string, ProductAlertFlags>;

export function readAlertState(): AlertStateMap {
  return mmkvGetJson<AlertStateMap>(KEY, {});
}

export function writeAlertState(state: AlertStateMap): void {
  mmkvSetJson(KEY, state);
}

export function patchAlertFlags(
  productId: string,
  patch: ProductAlertFlags,
): void {
  const all = readAlertState();
  all[productId] = { ...all[productId], ...patch };
  writeAlertState(all);
}

export function clearAlertFlags(productId: string): void {
  const all = readAlertState();
  delete all[productId];
  writeAlertState(all);
}
