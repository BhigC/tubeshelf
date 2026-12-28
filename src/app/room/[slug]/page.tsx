'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Pause,
  Play,
  ShoppingBag,
} from 'lucide-react';
import { AgoraStage } from '@/components/AgoraStage';
import { Navbar } from '@/components/Navbar';
import { QuizBar } from '@/components/QuizBar';
import { getActiveItemId, ShopShelf } from '@/components/ShopShelf';
import { formatTimestamp, type RoomSyncEvent } from '@/lib/agora';
import { findLocalRoom, resolveRoomWithLocal, saveLocalRoom } from '@/lib/local-rooms';
import type { ClassroomRoom, LessonStep, OrderRecord } from '@/lib/types';

export default function ClassroomPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : '';

  const [room, setRoom] = useState<ClassroomRoom | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [currentSec, setCurrentSec] = useState(0);
  const [embedStartSec, setEmbedStartSec] = useState(0);
  const [isAutoAdvancing, setIsAutoAdvancing] = useState(false);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [syncEventTrigger, setSyncEventTrigger] = useState<RoomSyncEvent | null>(
    null,
  );

  useEffect(() => {
    setCurrentSec(0);
    setEmbedStartSec(0);
    setIsAutoAdvancing(false);
    setCompletedStepIds([]);
    setSyncEventTrigger(null);

    if (!slug) {
      setIsLoading(false);
      setNotFound(true);
      return;
    }

    let active = true;
    setIsLoading(true);
    setNotFound(false);

    async function loadRoom() {
      try {
        const response = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
          cache: 'no-store',
        });
        const payload = (await response.json().catch(() => null)) as
          | { room?: ClassroomRoom }
          | null;

        if (!active) return;

        if (response.ok && payload?.room) {
          const resolved = resolveRoomWithLocal(payload.room, slug) ?? payload.room;
          setRoom(resolved);
          saveLocalRoom(resolved);
          setNotFound(false);
          return;
        }
      } catch {
        // Fall through to localStorage fallback below.
      }

      if (!active) return;
      const fallbackRoom = findLocalRoom(slug);
      if (fallbackRoom) {
        setRoom(fallbackRoom);
        setNotFound(false);
      } else {
        setRoom(null);
        setNotFound(true);
      }
    }

    void loadRoom().finally(() => {
      if (active) {
        setIsLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!isAutoAdvancing || !room) return;

    const timer = window.setInterval(() => {
      setCurrentSec((prev) => Math.min(prev + 1, room.durationSec));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isAutoAdvancing, room]);

  useEffect(() => {
    if (isAutoAdvancing && room && currentSec >= room.durationSec) {
      setIsAutoAdvancing(false);
    }
  }, [isAutoAdvancing, room, currentSec]);

  const currentStepIndex = useMemo(() => {
    if (!room || room.steps.length === 0) return 0;
    const matchIndex = room.steps.findIndex(
      (step) => currentSec >= step.startSec && currentSec < step.endSec,
    );
    if (matchIndex !== -1) return matchIndex;
    return currentSec >= room.steps[room.steps.length - 1].startSec
      ? room.steps.length - 1
      : 0;
  }, [room, currentSec]);

  const currentStep = room?.steps[currentStepIndex] ?? null;

  const activeItem = useMemo(() => {
    if (!room) return null;
    const activeId = getActiveItemId(room.items, currentSec, currentStep?.id);
    return room.items.find((item) => item.id === activeId) ?? null;
  }, [room, currentSec, currentStep?.id]);

  const handleSelectChapter = useCallback((step: LessonStep) => {
    setCurrentSec(step.startSec);
    setEmbedStartSec(step.startSec);
  }, []);

  const handleSyncSeek = useCallback((sec: number) => {
    const safeSec = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
    setCurrentSec(safeSec);
    setEmbedStartSec(safeSec);
  }, []);

  const handleCompleteStep = useCallback((stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev : [...prev, stepId],
    );
  }, []);

  const handleOrderComplete = useCallback(
    (order: OrderRecord, updatedRoom: ClassroomRoom) => {
      setRoom((prev) => {
        // Preserve any locally-sponsored items if serverless instance was cold
        const mergedRoom = prev
          ? {
              ...updatedRoom,
              items: prev.items.map((existingItem) => {
                const ordered = order.itemIds.includes(existingItem.id);
                return ordered
                  ? {
                      ...existingItem,
                      purchases: existingItem.purchases + 1,
                      clicks: existingItem.clicks + 1,
                    }
                  : existingItem;
              }),
              earningsUsd: Math.round((prev.earningsUsd + order.creatorShareUsd) * 100) / 100,
              totalOrders: prev.totalOrders + 1,
            }
          : updatedRoom;
        saveLocalRoom(mergedRoom, true);
        return mergedRoom;
      });
      setSyncEventTrigger({
        type: 'order',
        buyerName: order.buyerName,
        creatorShareUsd: order.creatorShareUsd,
      });
    },
    [],
  );

  const handleToggleClock = () => {
    if (!room) return;
    if (!isAutoAdvancing && currentSec >= room.durationSec) {
      setCurrentSec(0);
      setEmbedStartSec(0);
    }
    setIsAutoAdvancing((prev) => !prev);
  };

  const scrollToShopShelf = () => {
    document
      .getElementById('shop-shelf')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-default)] text-[var(--text-primary)]">
        <Navbar activeRoute="room" />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <div className="mb-4 h-5 w-32 animate-pulse rounded bg-[var(--bg-paper)]" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <div className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]">
                <div className="h-16 animate-pulse bg-[var(--bg-light)]" />
                <div className="aspect-video w-full animate-pulse bg-[#141414]" />
                <div className="h-32 animate-pulse bg-[var(--bg-paper)]" />
              </div>
              <div className="h-56 animate-pulse rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]" />
            </div>
            <div className="space-y-6 lg:col-span-4">
              <div className="h-80 animate-pulse rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]" />
              <div className="h-96 animate-pulse rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <div className="min-h-screen bg-[var(--bg-default)] text-[var(--text-primary)]">
        <Navbar activeRoute="room" />
        <main className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
          <h1 className="font-display text-3xl font-bold text-[var(--text-primary)]">
            Classroom not found
          </h1>
          <p className="mt-3 text-base text-[var(--text-secondary)]">
            This live room may have expired or the link might have a typo. Head back home to open a
            live classroom or paste a YouTube video link.
          </p>
          <Link
            href="/"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-light)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to all live rooms</span>
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-default)] text-[var(--text-primary)]">
      <Navbar
        activeRoute="room"
        liveEarningsUsd={room.earningsUsd}
        activeLearners={room.activeLearners}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All live rooms</span>
          </Link>
          <span className="text-xs text-[var(--text-muted)]">
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">
              {room.totalOrders}
            </span>{' '}
            {room.totalOrders === 1 ? 'order' : 'orders'} placed in this room
          </span>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <section
              aria-label="Lesson video and chapters"
              className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                    {room.title}
                  </h1>
                  <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                    {room.creatorName}
                    <span className="mx-2 text-[var(--text-muted)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[var(--text-muted)]">{room.category}</span>
                  </p>
                </div>

                {activeItem && (
                  <button
                    type="button"
                    onClick={scrollToShopShelf}
                    className="inline-flex max-w-full items-center gap-2 rounded-full bg-[rgba(208,147,114,0.16)] px-3.5 py-1.5 text-left text-xs font-medium text-[var(--secondary-light)] transition-colors hover:bg-[rgba(208,147,114,0.24)]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-[var(--secondary)]" aria-hidden="true" />
                    <span className="shrink-0 font-semibold text-[var(--secondary)]">
                      On Screen Now
                    </span>
                    <span className="truncate text-[var(--text-primary)]">
                      {activeItem.name}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-[var(--text-secondary)]">
                      ${activeItem.priceUsd.toFixed(2)}
                    </span>
                  </button>
                )}
              </div>

              <div className="aspect-video w-full border-t border-[var(--border-main)] bg-[#0f0f0f]">
                <iframe
                  key={`${room.youtubeId}-${embedStartSec}`}
                  src={`https://www.youtube.com/embed/${room.youtubeId}?start=${embedStartSec}&rel=0&modestbranding=1`}
                  title={room.title}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>

              <div className="border-t border-[var(--border-main)] px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                      Chapters
                    </h2>
                    <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                      {formatTimestamp(currentSec)} / {formatTimestamp(room.durationSec)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleClock}
                    aria-pressed={isAutoAdvancing}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isAutoAdvancing
                        ? 'bg-[rgba(126,179,193,0.16)] text-[var(--primary-light)] hover:bg-[rgba(126,179,193,0.24)]'
                        : 'bg-[var(--bg-light)] text-[var(--text-secondary)] hover:bg-[#303030] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {isAutoAdvancing ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isAutoAdvancing ? 'Pause clock' : 'Auto-advance clock'}
                    </span>
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {room.steps.map((step, index) => {
                    const isActive = index === currentStepIndex;
                    const isDone = completedStepIds.includes(step.id);

                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => handleSelectChapter(step)}
                        className={`flex flex-col items-start rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                          isActive
                            ? 'bg-[rgba(126,179,193,0.16)] text-[var(--primary-light)] ring-1 ring-inset ring-[var(--primary)]'
                            : 'bg-[var(--bg-light)] text-[var(--text-secondary)] hover:bg-[#303030] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2 text-xs">
                          <span
                            className={`font-mono tabular-nums ${
                              isActive
                                ? 'text-[var(--primary)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {formatTimestamp(step.startSec)}
                          </span>
                          {isDone && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-[var(--success)]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <span className="mt-1 line-clamp-2 text-xs font-medium leading-snug">
                          {step.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {currentStep && (
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {currentStep.summary}
                  </p>
                )}
              </div>
            </section>

            <QuizBar
              steps={room.steps}
              currentStepIndex={currentStepIndex}
              completedStepIds={completedStepIds}
              onCompleteStep={handleCompleteStep}
            />
          </div>

          <div className="space-y-6 lg:col-span-4">
            <AgoraStage
              roomSlug={room.slug}
              creatorName={room.creatorName}
              activeLearners={room.activeLearners}
              currentSec={currentSec}
              onSyncSeek={handleSyncSeek}
              syncEventTrigger={syncEventTrigger}
            />

            <div id="shop-shelf" className="scroll-mt-20">
              <ShopShelf
                roomSlug={room.slug}
                items={room.items}
                currentSec={currentSec}
                activeStepId={currentStep?.id}
                onOrderComplete={handleOrderComplete}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
