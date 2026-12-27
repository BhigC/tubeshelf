'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { formatTimestamp } from '@/lib/agora';
import { calculateOrderSplit } from '@/lib/pricing';
import type { ClassroomRoom, OrderRecord, ShoppableItem } from '@/lib/types';

export interface ShopShelfProps {
  roomSlug: string;
  items: ShoppableItem[];
  currentSec: number;
  activeStepId?: string;
  onOrderComplete: (order: OrderRecord, updatedRoom: ClassroomRoom) => void;
}

export function getActiveItemId(
  items: ShoppableItem[],
  currentSec: number,
  activeStepId?: string,
): string | null {
  if (items.length === 0) return null;

  if (activeStepId) {
    const stepItems = items
      .filter((item) => item.stepId === activeStepId)
      .sort(
        (a, b) =>
          Math.abs(currentSec - a.timestampSec) -
          Math.abs(currentSec - b.timestampSec),
      );
    if (stepItems.length > 0) {
      return stepItems[0].id;
    }
  }

  const withinWindow = items
    .map((item) => ({
      item,
      distance: Math.abs(currentSec - item.timestampSec),
    }))
    .filter((entry) => entry.distance <= 35)
    .sort((a, b) =>
      a.distance !== b.distance
        ? a.distance - b.distance
        : a.item.timestampSec - b.item.timestampSec,
    );

  if (withinWindow.length > 0) {
    return withinWindow[0].item.id;
  }

  const priorItems = items
    .filter((item) => item.timestampSec <= currentSec)
    .sort((a, b) => b.timestampSec - a.timestampSec);

  return priorItems[0]?.id ?? null;
}

export function ShopShelf({
  roomSlug,
  items,
  currentSec,
  activeStepId,
  onOrderComplete,
}: ShopShelfProps) {
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<OrderRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeItemId = getActiveItemId(items, currentSec, activeStepId);
  const bundleSplit =
    items.length > 0
      ? calculateOrderSplit(
          items.map((item) => item.priceUsd),
          true,
        )
      : null;

  const submitOrder = async (itemIds: string[], isBundle: boolean, key: string) => {
    setPendingKey(key);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomSlug,
          itemIds,
          isBundle,
          buyerName: 'Guest Learner',
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { order?: OrderRecord; room?: ClassroomRoom; error?: string }
        | null;

      if (!response.ok || !payload?.order || !payload?.room) {
        setErrorMessage(
          payload?.error ?? 'Could not complete that order right now. Please try again.',
        );
        return;
      }

      setLastOrder(payload.order);
      onOrderComplete(payload.order, payload.room);
    } catch {
      setErrorMessage(
        'Connection error while placing your sandbox order. Please try again.',
      );
    } finally {
      setPendingKey(null);
    }
  };

  return (
    <section
      aria-label="Shop What's On Screen"
      className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]"
    >
      <div className="px-5 py-4">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-[var(--secondary)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Shop What&apos;s On Screen
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Instant sandbox checkout, no login needed.
        </p>
      </div>

      {lastOrder && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 border-t border-[rgba(116,189,151,0.35)] bg-[rgba(116,189,151,0.12)] px-5 py-3.5"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]"
              aria-hidden="true"
            />
            <div className="text-xs leading-relaxed">
              <p className="font-medium text-[var(--success)]">
                Order confirmed.{' '}
                <span className="font-mono tabular-nums">
                  +${lastOrder.creatorShareUsd.toFixed(2)}
                </span>{' '}
                sent to creator
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                Split:{' '}
                <span className="font-mono tabular-nums">
                  75%
                </span>{' '}
                creator (
                <span className="font-mono tabular-nums">
                  ${lastOrder.creatorShareUsd.toFixed(2)}
                </span>
                ) ·{' '}
                <span className="font-mono tabular-nums">15%</span> platform (
                <span className="font-mono tabular-nums">
                  ${lastOrder.platformShareUsd.toFixed(2)}
                </span>
                ) ·{' '}
                <span className="font-mono tabular-nums">10%</span> learner pool (
                <span className="font-mono tabular-nums">
                  ${lastOrder.poolShareUsd.toFixed(2)}
                </span>
                )
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLastOrder(null)}
            aria-label="Dismiss order confirmation"
            className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-light)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 border-t border-[rgba(219,128,144,0.35)] bg-[rgba(219,128,144,0.12)] px-5 py-3.5 text-xs text-[var(--error)]"
        >
          <p className="leading-relaxed">{errorMessage}</p>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
            className="rounded-md p-1 text-[var(--error)] transition-colors hover:bg-[var(--bg-light)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="border-t border-[var(--border-main)] px-5 py-8 text-center text-sm text-[var(--text-muted)]">
          No lesson tools are linked to this video yet.
        </div>
      ) : (
        <div>
          {items.map((item, index) => {
            const isActive = item.id === activeItemId;
            const prevIsActive = index > 0 && items[index - 1].id === activeItemId;
            const isBuying = pendingKey === item.id;

            return (
              <div
                key={item.id}
                className={`px-5 py-4 transition-colors ${
                  isActive
                    ? 'border-y border-[var(--secondary)] bg-[rgba(208,147,114,0.09)]'
                    : prevIsActive
                      ? 'bg-transparent'
                      : 'border-t border-[var(--border-main)] bg-transparent'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.name}
                  </h3>
                  {isActive && (
                    <span className="rounded-full bg-[var(--secondary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--secondary-contrast)]">
                      On Screen Now
                    </span>
                  )}
                  {item.isSponsored && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(126,179,193,0.14)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary)]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Sponsored
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                  <span>{item.brand}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[var(--primary)]">
                    {formatTimestamp(item.timestampSec)}
                  </span>
                  {item.affiliateUrl && (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={item.affiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--text-secondary)] transition-colors hover:text-[var(--primary)]"
                      >
                        <span>Details</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
                    ${item.priceUsd.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    disabled={pendingKey !== null}
                    onClick={() => void submitOrder([item.id], false, item.id)}
                    className="rounded-lg bg-[var(--bg-light)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[rgba(126,179,193,0.2)] hover:text-[var(--primary-light)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isBuying ? 'Buying...' : 'Buy Now'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {bundleSplit && (
        <div
          className={`bg-[#1c1c1c] px-5 py-4 ${
            items[items.length - 1]?.id === activeItemId
              ? ''
              : 'border-t border-[var(--border-main)]'
          }`}
        >
          <button
            type="button"
            disabled={pendingKey !== null}
            onClick={() =>
              void submitOrder(
                items.map((item) => item.id),
                true,
                'bundle',
              )
            }
            className="flex w-full items-center justify-between gap-3 rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-light)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span className="inline-flex items-center gap-2 text-left">
              <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {pendingKey === 'bundle'
                  ? 'Completing bundle...'
                  : items.length === 1
                    ? 'Buy Lesson Tool (10% off)'
                    : `Buy All ${items.length} Lesson Tools (10% off)`}
              </span>
            </span>
            <span className="flex shrink-0 items-baseline gap-1.5 font-mono tabular-nums">
              {bundleSplit.discountUsd > 0 && (
                <span className="text-xs font-normal line-through opacity-70">
                  ${bundleSplit.subtotalUsd.toFixed(2)}
                </span>
              )}
              <span>${bundleSplit.totalUsd.toFixed(2)}</span>
            </span>
          </button>

          <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
            Saves{' '}
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">
              ${bundleSplit.discountUsd.toFixed(2)}
            </span>{' '}
            · splits{' '}
            <span className="font-mono tabular-nums">75%</span> creator /{' '}
            <span className="font-mono tabular-nums">15%</span> platform /{' '}
            <span className="font-mono tabular-nums">10%</span> learner pool
          </p>
        </div>
      )}
    </section>
  );
}
