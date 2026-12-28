'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Clock,
  Code2,
  Flame,
  Link2,
  Loader2,
  PlayCircle,
  Radio,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { formatTimestamp } from '@/lib/agora';
import { loadLocalRooms, mergeRooms, saveLocalRoom } from '@/lib/local-rooms';
import type { ClassroomRoom } from '@/lib/types';

function getCategoryStyle(category: string): {
  bandClass: string;
  accentClass: string;
  Icon: typeof Flame;
} {
  const normalized = category.toLowerCase();
  if (normalized.includes('cook') || normalized.includes('kitchen')) {
    return {
      bandClass: 'bg-[rgba(208,147,114,0.14)]',
      accentClass: 'text-[var(--secondary-light)]',
      Icon: Flame,
    };
  }
  if (normalized.includes('cod') || normalized.includes('dev')) {
    return {
      bandClass: 'bg-[rgba(126,179,193,0.14)]',
      accentClass: 'text-[var(--primary-light)]',
      Icon: Code2,
    };
  }
  if (normalized.includes('camera') || normalized.includes('film') || normalized.includes('light')) {
    return {
      bandClass: 'bg-[rgba(116,189,151,0.14)]',
      accentClass: 'text-[var(--success)]',
      Icon: Camera,
    };
  }
  return {
    bandClass: 'bg-[rgba(126,179,193,0.11)]',
    accentClass: 'text-[var(--primary-light)]',
    Icon: PlayCircle,
  };
}

export default function HomePage() {
  const router = useRouter();
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [rooms, setRooms] = useState<ClassroomRoom[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [roomsError, setRoomsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchRooms() {
      const localRooms = loadLocalRooms();
      try {
        const response = await fetch('/api/rooms', { cache: 'no-store' });
        const payload = (await response.json().catch(() => null)) as
          | { rooms?: ClassroomRoom[]; error?: string }
          | null;

        if (!active) return;

        if (!response.ok || !Array.isArray(payload?.rooms)) {
          if (localRooms.length > 0) {
            setRooms(localRooms);
            setRoomsError(null);
          } else {
            setRoomsError('Could not load live rooms right now. Please refresh to try again.');
          }
          return;
        }

        setRooms(mergeRooms(payload.rooms, localRooms));
        setRoomsError(null);
      } catch {
        if (!active) return;
        if (localRooms.length > 0) {
          setRooms(localRooms);
          setRoomsError(null);
        } else {
          setRoomsError('Connection error while loading live rooms. Please refresh to try again.');
        }
      } finally {
        if (active) {
          setIsLoadingRooms(false);
        }
      }
    }

    void fetchRooms();
    return () => {
      active = false;
    };
  }, []);

  const totalLearners = useMemo(() => {
    if (rooms.length === 0) return undefined;
    return rooms.reduce((sum, room) => sum + room.activeLearners, 0);
  }, [rooms]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = youtubeUrl.trim();
    if (!trimmed) {
      setFormError('Paste a YouTube link first so we can build your classroom.');
      return;
    }

    setIsGenerating(true);
    setFormError(null);

    try {
      const response = await fetch('/api/rooms/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl: trimmed }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { room?: ClassroomRoom; error?: string }
        | null;

      if (!response.ok || !payload?.room) {
        setFormError(
          payload?.error ??
            'That link does not look like a valid YouTube video. Try a watch, youtu.be, or Shorts URL.',
        );
        return;
      }

      saveLocalRoom(payload.room, true);
      router.push(`/room/${payload.room.slug}`);
    } catch {
      setFormError('Could not reach the classroom builder. Please try again in a moment.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-default)] text-[var(--text-primary)]">
      <Navbar activeRoute="home" activeLearners={totalLearners} />

      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-4 pt-16 pb-14 text-center sm:px-6 sm:pt-24 sm:pb-16">
          <h1 className="font-display text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
            Turn any YouTube video into a live shoppable class.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Paste a YouTube tutorial link below. Watch together live, learn step-by-step, and buy
            the exact tools shown on screen. Creators keep 75% from Day 1.
          </p>

          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="mx-auto mt-9 max-w-2xl"
            noValidate
          >
            <label htmlFor="youtube-url-input" className="sr-only">
              YouTube video URL
            </label>
            <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-paper)] p-2 transition-colors focus-within:border-[var(--primary)] sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 sm:py-0">
                <Link2 className="h-5 w-5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  id="youtube-url-input"
                  type="text"
                  inputMode="url"
                  value={youtubeUrl}
                  onChange={(event) => {
                    setYoutubeUrl(event.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Paste any YouTube link here (e.g. youtube.com/watch?v=...)"
                  autoComplete="off"
                  className="w-full min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:text-base"
                />
              </div>

              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3.5 text-sm font-semibold text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-light)] disabled:cursor-not-allowed disabled:opacity-65 sm:text-base"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Building Room...</span>
                  </>
                ) : (
                  <>
                    <span>Open Classroom</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>

            {formError && (
              <p
                role="alert"
                className="mt-3 inline-flex items-center gap-2 text-sm text-[var(--error)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </p>
            )}
          </form>

          <div className="mx-auto mt-12 grid max-w-2xl grid-cols-1 gap-6 border-t border-[var(--border-main)] pt-8 text-left sm:grid-cols-3 sm:gap-8">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[rgba(126,179,193,0.12)] text-[var(--primary)]">
                <Link2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  1. Paste Link
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Any watch, Shorts, or youtu.be tutorial URL works instantly.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[rgba(126,179,193,0.12)] text-[var(--primary)]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  2. Learn Live
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Follow synced chapters, quick checks, and live Q&amp;A.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[rgba(116,189,151,0.12)] text-[var(--success)]">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  3. Shop &amp; Earn
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Buy tools on screen while creators keep 75% of every sale.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="live-rooms-heading"
          className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6"
        >
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
            <h2
              id="live-rooms-heading"
              className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl"
            >
              Or jump straight into a live room
            </h2>
            {!isLoadingRooms && rooms.length > 0 && (
              <p className="text-sm text-[var(--text-muted)]">
                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  {rooms.length}
                </span>{' '}
                open {rooms.length === 1 ? 'classroom' : 'classrooms'} · no account needed
              </p>
            )}
          </div>

          {isLoadingRooms ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]"
                  aria-hidden="true"
                >
                  <div className="h-28 animate-pulse bg-[var(--bg-light)]" />
                  <div className="space-y-3 p-5">
                    <div className="h-5 w-3/4 animate-pulse rounded bg-[var(--bg-light)]" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--bg-light)]" />
                    <div className="mt-4 h-10 w-full animate-pulse rounded bg-[var(--bg-light)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : roomsError ? (
            <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] px-6 py-10 text-center">
              <p className="text-sm text-[var(--error)]">{roomsError}</p>
            </div>
          ) : rooms.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] px-6 py-12 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                No classrooms are open yet. Paste any YouTube link above to launch the first one.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {rooms.map((room) => {
                const { bandClass, accentClass, Icon } = getCategoryStyle(room.category);
                const kitPrice = room.items.reduce((sum, item) => sum + item.priceUsd, 0);

                return (
                  <Link
                    key={room.slug}
                    href={`/room/${room.slug}`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div
                      className={`relative aspect-video w-full overflow-hidden ${bandClass}`}
                    >
                      <img
                        src={room.thumbnailUrl}
                        alt={room.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#181818]/90 via-[#181818]/25 to-[#181818]/55"
                        aria-hidden="true"
                      />

                      <div className="absolute inset-x-4 top-3.5 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full bg-[#181818]/80 px-2.5 py-1 text-xs font-medium backdrop-blur-sm ${accentClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{room.category}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#181818]/85 px-2.5 py-1 text-xs font-medium text-[var(--success)] backdrop-blur-sm">
                          <Radio className="h-3 w-3" aria-hidden="true" />
                          <span className="font-mono tabular-nums">{room.activeLearners}</span>
                          <span>live</span>
                        </span>
                      </div>

                      <div
                        className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        aria-hidden="true"
                      >
                        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[#181818]/80 text-[var(--text-primary)] transition-transform duration-200 group-hover:scale-105 group-hover:border-[var(--primary)] group-hover:text-[var(--primary-light)]">
                          <PlayCircle className="h-6 w-6" />
                        </span>
                      </div>

                      <div className="absolute inset-x-4 bottom-3 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                        <span>
                          {room.steps.length} steps · {room.items.length} tools
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-[#181818]/80 px-1.5 py-0.5 font-mono tabular-nums">
                          <Clock className="h-3 w-3 opacity-80" aria-hidden="true" />
                          {formatTimestamp(room.durationSec)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="font-display text-lg font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--primary-light)] transition-colors">
                        {room.title}
                      </h3>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {room.creatorName}
                      </p>

                      <div className="mt-auto pt-5">
                        <div className="flex items-end justify-between gap-3 border-t border-[var(--border-main)] pt-4">
                          <div>
                            <p className="text-xs text-[var(--text-muted)]">Full kit</p>
                            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                              ${kitPrice.toFixed(2)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-[var(--text-muted)]">Creator earned</p>
                            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--success)]">
                              ${room.earningsUsd.toFixed(2)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between text-sm font-medium text-[var(--primary)]">
                          <span>Enter Room</span>
                          <ArrowRight
                            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[var(--border-main)] bg-[var(--bg-paper)]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 text-sm sm:flex-row sm:items-center sm:px-6">
          <p className="text-[var(--text-muted)]">
            Revenue split:{' '}
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">75%</span>{' '}
            Creator ·{' '}
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">15%</span>{' '}
            Platform ·{' '}
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">10%</span>{' '}
            Brand Pool
          </p>
          <Link
            href="/brands"
            className="inline-flex items-center gap-1.5 font-medium text-[var(--secondary-light)] transition-colors hover:text-[var(--secondary)]"
          >
            <span>Are you a brand? Sponsor a lesson timestamp</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
