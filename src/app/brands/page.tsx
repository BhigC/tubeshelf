'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { formatTimestamp } from '@/lib/agora';
import { loadLocalRooms, mergeRooms, saveLocalRoom } from '@/lib/local-rooms';
import type { ClassroomRoom, ShoppableItem } from '@/lib/types';

interface InventoryRow {
  room: ClassroomRoom;
  item: ShoppableItem;
}

export default function BrandsPage() {
  const [rooms, setRooms] = useState<ClassroomRoom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [roomSlug, setRoomSlug] = useState('');
  const [timestampSec, setTimestampSec] = useState('24');
  const [productName, setProductName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [priceUsd, setPriceUsd] = useState('49');
  const [sponsorCpaUsd, setSponsorCpaUsd] = useState('6.50');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [launchedInfo, setLaunchedInfo] = useState<{
    roomSlug: string;
    roomTitle: string;
    productName: string;
    timestampSec: number;
  } | null>(null);

  const productInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchRooms() {
      const localRooms = loadLocalRooms();
      try {
        const response = await fetch('/api/rooms', { cache: 'no-store' });
        const payload = (await response.json().catch(() => null)) as
          | { rooms?: ClassroomRoom[] }
          | null;

        if (!active) return;

        if (!response.ok || !Array.isArray(payload?.rooms)) {
          if (localRooms.length > 0) {
            setRooms(localRooms);
            setRoomSlug(localRooms[0].slug);
          } else {
            setLoadError('Could not load classroom inventory right now.');
          }
          return;
        }

        const merged = mergeRooms(payload.rooms, localRooms);
        setRooms(merged);
        if (merged.length > 0) {
          setRoomSlug((prev) => prev || merged[0].slug);
        }
        setLoadError(null);
      } catch {
        if (!active) return;
        if (localRooms.length > 0) {
          setRooms(localRooms);
          setRoomSlug(localRooms[0].slug);
        } else {
          setLoadError('Connection error while loading classroom inventory.');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void fetchRooms();
    return () => {
      active = false;
    };
  }, []);

  const inventoryRows = useMemo<InventoryRow[]>(() => {
    const rows: InventoryRow[] = [];
    for (const room of rooms) {
      for (const item of room.items) {
        rows.push({ room, item });
      }
    }
    return rows;
  }, [rooms]);

  const metrics = useMemo(() => {
    let totalGmv = 0;
    let totalClicks = 0;
    let totalPurchases = 0;

    for (const row of inventoryRows) {
      totalGmv += row.item.priceUsd * row.item.purchases;
      totalClicks += row.item.clicks;
      totalPurchases += row.item.purchases;
    }

    const avgCvrPct = totalClicks > 0 ? (totalPurchases / totalClicks) * 100 : 0;
    const creatorPayouts = totalGmv * 0.75;

    return {
      totalGmv,
      avgCvrPct,
      creatorPayouts,
      totalPurchases,
    };
  }, [inventoryRows]);

  const totalLearners = useMemo(() => {
    if (rooms.length === 0) return undefined;
    return rooms.reduce((sum, room) => sum + room.activeLearners, 0);
  }, [rooms]);

  const handleSelectSlot = (row: InventoryRow) => {
    setRoomSlug(row.room.slug);
    setTimestampSec(String(row.item.timestampSec));
    setProductName(row.item.name);
    setBrandName(row.item.brand);
    setPriceUsd(String(row.item.priceUsd));
    setSponsorCpaUsd(
      row.item.sponsorCpaUsd > 0 ? String(row.item.sponsorCpaUsd) : '6.50',
    );
    setFormError(null);
    setLaunchedInfo(null);

    document
      .getElementById('sponsor-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      productInputRef.current?.focus();
    }, 250);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setLaunchedInfo(null);

    const parsedTimestamp = Number(timestampSec);
    const parsedPrice = Number(priceUsd);
    const parsedCpa = Number(sponsorCpaUsd);

    if (!roomSlug) {
      setFormError('Choose a classroom room first.');
      return;
    }
    if (timestampSec.trim() === '' || !Number.isInteger(parsedTimestamp) || parsedTimestamp < 0) {
      setFormError('Timestamp must be a whole number of seconds (0 or higher).');
      return;
    }
    if (productName.trim().length < 2) {
      setFormError('Enter a product name (at least 2 characters).');
      return;
    }
    if (brandName.trim().length < 1) {
      setFormError('Enter your brand name.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('Product price must be greater than $0.');
      return;
    }
    if (!Number.isFinite(parsedCpa) || parsedCpa <= 0) {
      setFormError('Sponsor CPA must be greater than $0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/sponsors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomSlug,
          timestampSec: parsedTimestamp,
          name: productName.trim(),
          brand: brandName.trim(),
          priceUsd: parsedPrice,
          sponsorCpaUsd: parsedCpa,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { item?: ShoppableItem; room?: ClassroomRoom; error?: string }
        | null;

      if (!response.ok || !payload?.room || !payload?.item) {
        setFormError(
          payload?.error ?? 'Could not launch this placement right now. Please try again.',
        );
        return;
      }

      const updatedRoom = payload.room;
      setRooms((prev) =>
        prev.map((candidate) =>
          candidate.slug === updatedRoom.slug ? updatedRoom : candidate,
        ),
      );
      saveLocalRoom(updatedRoom, true);
      setLaunchedInfo({
        roomSlug: updatedRoom.slug,
        roomTitle: updatedRoom.title,
        productName: payload.item.name,
        timestampSec: payload.item.timestampSec,
      });
    } catch {
      setFormError('Connection error while launching the sponsored placement.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-default)] text-[var(--text-primary)]">
      <Navbar activeRoute="brands" activeLearners={totalLearners} />

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Sponsor a lesson timestamp
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Place your product right where learners need it most and track live conversion ROI.
          </p>
        </div>

        <section
          aria-label="Platform metrics"
          className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5"
        >
          <div className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] p-5">
            <p className="text-sm text-[var(--text-muted)]">Total Classroom GMV</p>
            <p className="mt-2 truncate font-mono text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)] lg:text-[28px]">
              {isLoading ? '—' : `$${metrics.totalGmv.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Across{' '}
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                {metrics.totalPurchases}
              </span>{' '}
              tracked item purchases
            </p>
          </div>

          <div className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] p-5">
            <p className="text-sm text-[var(--text-muted)]">
              Avg Timestamp Conversion
            </p>
            <p className="mt-2 truncate font-mono text-2xl font-semibold tracking-tight tabular-nums text-[var(--primary)] lg:text-[28px]">
              {isLoading ? '—' : `${metrics.avgCvrPct.toFixed(1)}%`}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Learners buy during active lesson demos
            </p>
          </div>

          <div className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] p-5">
            <p className="text-sm text-[var(--text-muted)]">Creator Payouts (75%)</p>
            <p className="mt-2 truncate font-mono text-2xl font-semibold tracking-tight tabular-nums text-[var(--success)] lg:text-[28px]">
              {isLoading ? '—' : `$${metrics.creatorPayouts.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Paid directly to educators on every order
            </p>
          </div>
        </section>

        <section
          aria-labelledby="inventory-heading"
          className="mt-8 overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4 sm:px-6">
            <h2
              id="inventory-heading"
              className="font-display text-xl font-semibold text-[var(--text-primary)]"
            >
              Live Inventory
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Pick any slot below to pre-fill the sponsor form.
            </p>
          </div>

          {loadError ? (
            <div className="border-t border-[var(--border-main)] px-6 py-10 text-center text-sm text-[var(--error)]">
              {loadError}
            </div>
          ) : isLoading ? (
            <div className="space-y-3 border-t border-[var(--border-main)] p-6">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-10 animate-pulse rounded-lg bg-[var(--bg-light)]"
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : inventoryRows.length === 0 ? (
            <div className="border-t border-[var(--border-main)] px-6 py-10 text-center text-sm text-[var(--text-muted)]">
              No shoppable slots are available yet. Open a classroom from the home page first.
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-[var(--border-main)]">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#1c1c1c] text-xs font-medium text-[var(--text-muted)]">
                    <th className="px-4 py-3 sm:px-5">Room</th>
                    <th className="px-3 py-3">Time</th>
                    <th className="px-3 py-3">Product &amp; Brand</th>
                    <th className="hidden px-3 py-3 sm:table-cell">Status</th>
                    <th className="hidden px-3 py-3 text-right lg:table-cell">Purchases</th>
                    <th className="hidden px-3 py-3 text-right lg:table-cell">Est. ROAS</th>
                    <th className="px-4 py-3 text-right sm:px-5">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryRows.map((row) => {
                    const isSponsored = row.item.isSponsored;
                    const hasRoas = isSponsored && row.item.sponsorCpaUsd > 0;
                    const estRoas = hasRoas
                      ? row.item.priceUsd / row.item.sponsorCpaUsd
                      : null;

                    return (
                      <tr
                        key={`${row.room.slug}-${row.item.id}`}
                        className="border-t border-[var(--border-main)] transition-colors hover:bg-[rgba(255,255,255,0.02)]"
                      >
                        <td className="px-4 py-3.5 sm:px-5">
                          <Link
                            href={`/room/${row.room.slug}`}
                            className="font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--primary)]"
                          >
                            {row.room.title}
                          </Link>
                          <p className="text-xs text-[var(--text-muted)]">
                            {row.room.creatorName}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 font-mono text-xs tabular-nums text-[var(--primary)]">
                          {formatTimestamp(row.item.timestampSec)}
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="font-medium text-[var(--text-primary)]">
                            {row.item.name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {row.item.brand} ·{' '}
                            <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                              ${row.item.priceUsd.toFixed(2)}
                            </span>
                            <span className="lg:hidden">
                              {' '}·{' '}
                              <span className="font-mono tabular-nums">
                                {row.item.purchases}
                              </span>{' '}
                              sold
                              {estRoas !== null ? ` · ${estRoas.toFixed(1)}x` : ''}
                            </span>
                          </p>
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-3.5 sm:table-cell">
                          {isSponsored ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(126,179,193,0.14)] px-2.5 py-1 text-xs font-medium text-[var(--primary)]">
                              <Sparkles className="h-3 w-3" aria-hidden="true" />
                              Sponsored
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-[rgba(208,147,114,0.14)] px-2.5 py-1 text-xs font-medium text-[var(--secondary-light)]">
                              Available
                            </span>
                          )}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-3.5 text-right font-mono tabular-nums text-[var(--text-secondary)] lg:table-cell">
                          {row.item.purchases}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-3.5 text-right lg:table-cell">
                          {estRoas !== null ? (
                            <span className="font-mono font-medium tabular-nums text-[var(--success)]">
                              {estRoas.toFixed(1)}x
                              {row.item.purchases === 0 && (
                                <span className="ml-1.5 font-sans text-xs font-normal text-[var(--text-muted)]">
                                  est.
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">Organic</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                          <button
                            type="button"
                            onClick={() => handleSelectSlot(row)}
                            className="rounded-lg bg-[var(--bg-light)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[rgba(208,147,114,0.2)] hover:text-[var(--secondary-light)]"
                          >
                            Select Slot
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          id="sponsor-form"
          aria-labelledby="sponsor-form-heading"
          className="mt-8 scroll-mt-20 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] p-5 sm:p-6"
        >
          <div className="max-w-xl">
            <h2
              id="sponsor-form-heading"
              className="font-display text-xl font-semibold text-[var(--text-primary)]"
            >
              Sponsor This Timestamp
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Updates the live classroom shelf right away so learners see your product on cue.
            </p>
          </div>

          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="mt-6 space-y-5"
            noValidate
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="sponsor-room"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Classroom Room
                </label>
                <select
                  id="sponsor-room"
                  value={roomSlug}
                  onChange={(event) => setRoomSlug(event.target.value)}
                  className="w-full rounded-xl border border-[var(--border-main)] bg-[#181818] px-3.5 py-2.5 text-sm text-[var(--text-primary)] transition-colors focus:border-[var(--primary)] focus:outline-none"
                >
                  {rooms.length === 0 && (
                    <option value="">No rooms available</option>
                  )}
                  {rooms.map((room) => (
                    <option key={room.slug} value={room.slug}>
                      {room.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sponsor-timestamp"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Timestamp (seconds)
                </label>
                <input
                  id="sponsor-timestamp"
                  type="number"
                  min={0}
                  step={1}
                  value={timestampSec}
                  onChange={(event) => setTimestampSec(event.target.value)}
                  className="w-full rounded-xl border border-[var(--border-main)] bg-[#181818] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[var(--text-primary)] transition-colors focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sponsor-brand"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Brand Name
                </label>
                <input
                  id="sponsor-brand"
                  type="text"
                  value={brandName}
                  onChange={(event) => setBrandName(event.target.value)}
                  placeholder="e.g. Fellow"
                  className="w-full rounded-xl border border-[var(--border-main)] bg-[#181818] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="sponsor-product"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Product Name
                </label>
                <input
                  ref={productInputRef}
                  id="sponsor-product"
                  type="text"
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  placeholder="e.g. Stagg EKG Kettle"
                  className="w-full rounded-xl border border-[var(--border-main)] bg-[#181818] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sponsor-price"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Price (USD)
                </label>
                <input
                  id="sponsor-price"
                  type="number"
                  min={1}
                  step="0.01"
                  value={priceUsd}
                  onChange={(event) => setPriceUsd(event.target.value)}
                  className="w-full rounded-xl border border-[var(--border-main)] bg-[#181818] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[var(--text-primary)] transition-colors focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sponsor-cpa"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Sponsor CPA (USD)
                </label>
                <input
                  id="sponsor-cpa"
                  type="number"
                  min={0.5}
                  step="0.25"
                  value={sponsorCpaUsd}
                  onChange={(event) => setSponsorCpaUsd(event.target.value)}
                  className="w-full rounded-xl border border-[var(--border-main)] bg-[#181818] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[var(--text-primary)] transition-colors focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="inline-flex items-center gap-2 rounded-xl bg-[rgba(219,128,144,0.12)] px-4 py-2.5 text-sm text-[var(--error)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </p>
            )}

            {launchedInfo && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[rgba(116,189,151,0.12)] px-4 py-3 text-sm"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]"
                    aria-hidden="true"
                  />
                  <p className="text-[var(--text-secondary)]">
                    <span className="font-medium text-[var(--success)]">
                      Placement live.
                    </span>{' '}
                    {launchedInfo.productName} is now featured in {launchedInfo.roomTitle} at{' '}
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {formatTimestamp(launchedInfo.timestampSec)}
                    </span>
                    .
                  </p>
                </div>

                <Link
                  href={`/room/${launchedInfo.roomSlug}`}
                  className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-[var(--primary)] transition-colors hover:text-[var(--primary-light)]"
                >
                  <span>View Live in Classroom</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-main)] pt-5">
              <p className="text-xs text-[var(--text-muted)]">
                Sponsored slots still pay creators{' '}
                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  75%
                </span>{' '}
                of every product sale.
              </p>
              <button
                type="submit"
                disabled={isSubmitting || rooms.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--secondary)] px-5 py-3 text-sm font-semibold text-[var(--secondary-contrast)] transition-colors hover:bg-[var(--secondary-light)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Launching...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Launch Sponsored Placement</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
