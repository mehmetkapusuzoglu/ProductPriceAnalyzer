import { create } from 'zustand';
import type { FilterChip } from '@ppa/shared';
import { mmkvGetJson, mmkvKeys, mmkvSetJson } from '../services/mmkv';

interface FiltersState {
  active: FilterChip[];
  toggle: (chip: FilterChip) => void;
  clear: () => void;
}

const initial = mmkvGetJson<{ active: FilterChip[] }>(mmkvKeys.filters, {
  active: [],
});

export const useFiltersStore = create<FiltersState>((set, get) => ({
  active: initial.active,
  toggle: (chip) => {
    const setChips = new Set(get().active);
    if (setChips.has(chip)) setChips.delete(chip);
    else setChips.add(chip);
    const active = [...setChips];
    set({ active });
    mmkvSetJson(mmkvKeys.filters, { active });
  },
  clear: () => {
    set({ active: [] });
    mmkvSetJson(mmkvKeys.filters, { active: [] });
  },
}));
