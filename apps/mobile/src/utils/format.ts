import type { Money } from '@ppa/shared';

export function formatTry(money: Money | number): string {
  const amount = typeof money === 'number' ? money : money.amount;
  return `${amount.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} TL`;
}
