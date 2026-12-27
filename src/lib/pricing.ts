export interface OrderSplit {
  subtotalUsd: number;
  discountUsd: number;
  totalUsd: number;
  creatorShareUsd: number;
  platformShareUsd: number;
  poolShareUsd: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateOrderSplit(
  pricesUsd: number[],
  isBundle: boolean,
): OrderSplit {
  if (pricesUsd.length === 0) {
    throw new Error('Cannot calculate order split for an empty item list.');
  }

  let rawSubtotal = 0;
  for (const price of pricesUsd) {
    if (!Number.isFinite(price) || price < 0) {
      throw new Error(`Invalid item price: ${price}. Prices must be non-negative finite numbers.`);
    }
    rawSubtotal += price;
  }

  const subtotalUsd = round2(rawSubtotal);
  const discountUsd = isBundle ? round2(subtotalUsd * 0.1) : 0;
  const totalUsd = round2(subtotalUsd - discountUsd);
  const platformShareUsd = round2(totalUsd * 0.15);
  const poolShareUsd = round2(totalUsd * 0.1);
  // Assign creator share as the residual so all shares always sum strictly to totalUsd.
  const creatorShareUsd = round2(totalUsd - platformShareUsd - poolShareUsd);

  return {
    subtotalUsd,
    discountUsd,
    totalUsd,
    creatorShareUsd,
    platformShareUsd,
    poolShareUsd,
  };
}
