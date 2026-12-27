'use client';

import Link from 'next/link';
import { Radio, Store } from 'lucide-react';

export interface NavbarProps {
  activeRoute: 'home' | 'room' | 'brands';
  liveEarningsUsd?: number;
  activeLearners?: number;
}

export function Navbar({
  activeRoute,
  liveEarningsUsd,
  activeLearners,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-main)] bg-[#181818]/[0.92] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-6 sm:gap-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-lg py-1 pr-1 text-[var(--text-primary)] transition-opacity hover:opacity-90"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="2" y="19" width="24" height="3.5" rx="1.75" fill="#d09372" />
              <rect x="5" y="24" width="18" height="2" rx="1" fill="#7eb3c1" fillOpacity="0.55" />
              <path
                d="M9 5.5C9 4.71 9.87 4.23 10.54 4.65L20.14 10.65C20.77 11.04 20.77 11.96 20.14 12.35L10.54 18.35C9.87 18.77 9 18.29 9 17.5V5.5Z"
                fill="#7eb3c1"
              />
            </svg>
            <span className="font-display text-lg font-semibold tracking-tight">
              TubeShelf
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/"
              aria-current={activeRoute === 'home' ? 'page' : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                activeRoute === 'home'
                  ? 'bg-[rgba(126,179,193,0.14)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-light)] hover:text-[var(--text-primary)]'
              }`}
            >
              Home
            </Link>
            <Link
              href="/brands"
              aria-current={activeRoute === 'brands' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                activeRoute === 'brands'
                  ? 'bg-[rgba(126,179,193,0.14)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-light)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>For Brands</span>
            </Link>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {activeLearners !== undefined && (
            <div
              className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(116,189,151,0.14)] px-3 py-1 text-xs font-medium text-[var(--success)]"
              aria-label={`${activeLearners} learners watching live`}
            >
              <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{activeLearners}</span>
              <span className="hidden sm:inline">live</span>
            </div>
          )}

          {liveEarningsUsd !== undefined && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(116,189,151,0.12)] px-3 py-1 text-xs text-[var(--text-secondary)]">
              <span className="hidden sm:inline">Earned:</span>
              <span className="font-mono font-medium tabular-nums text-[var(--success)]">
                ${liveEarningsUsd.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
