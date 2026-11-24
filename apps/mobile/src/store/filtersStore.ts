import { create } from 'zustand/react';
import type { FilterChip } from '@ppa/shared';
import { mmkvGetJson, mmkvKeys, mmkvSetJson } from '../services/mmkv';

interface FiltersState {
  active: FilterChip[];
  toggle: (chip: FilterChip) => void;
  clear: () => void;
}

function readInitial(): FilterChip[] {
  try {
    return mmkvGetJson<{ active: FilterChip[] }>(mmkvKeys.filters, {
      active: [],
    }).active;
  } catch {
    return [];
  }
}

export const useFiltersStore = create<FiltersState>((set, get) => ({
  active: readInitial(),
  toggle: (chip) => {
    const setChips = new Set(get().active);
    if (setChips.has(chip)) setChips.delete(chip);
    else setChips.add(chip);
    const active = [...setChips];
    set({ active });
    try {
      mmkvSetJson(mmkvKeys.filters, { active });
    } catch (e) {
      console.warn('[filtersStore] persist failed', e);
    }
  },
  clear: () => {
    set({ active: [] });
    try {
      mmkvSetJson(mmkvKeys.filters, { active: [] });
    } catch (e) {
      console.warn('[filtersStore] persist failed', e);
    }
  },
}));
