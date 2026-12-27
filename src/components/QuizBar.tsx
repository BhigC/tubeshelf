'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { LessonStep } from '@/lib/types';

export interface QuizBarProps {
  steps: LessonStep[];
  currentStepIndex: number;
  completedStepIds: string[];
  onCompleteStep: (stepId: string) => void;
}

export function QuizBar({
  steps,
  currentStepIndex,
  completedStepIds,
  onCompleteStep,
}: QuizBarProps) {
  const safeIndex =
    steps.length === 0
      ? 0
      : Math.min(Math.max(currentStepIndex, 0), steps.length - 1);
  const currentStep = steps[safeIndex];
  const isCompleted = currentStep
    ? completedStepIds.includes(currentStep.id)
    : false;

  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    isCompleted && currentStep ? currentStep.quiz.correctIndex : null,
  );

  useEffect(() => {
    if (!currentStep) {
      setSelectedIndex(null);
      return;
    }
    setSelectedIndex(
      completedStepIds.includes(currentStep.id)
        ? currentStep.quiz.correctIndex
        : null,
    );
  }, [currentStep?.id, completedStepIds]);

  const masteryPct =
    steps.length === 0
      ? 0
      : Math.min(100, Math.round((completedStepIds.length / steps.length) * 100));

  if (!currentStep) {
    return (
      <section
        aria-label="Quick Check"
        className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] p-5"
      >
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Quick Check
        </h2>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Quick checks will appear here once lesson steps are loaded.
        </p>
      </section>
    );
  }

  const handleSelectOption = (index: number) => {
    setSelectedIndex(index);
    if (index === currentStep.quiz.correctIndex && !isCompleted) {
      onCompleteStep(currentStep.id);
    }
  };

  const answeredCorrectly =
    isCompleted || selectedIndex === currentStep.quiz.correctIndex;
  const answeredWrong =
    selectedIndex !== null && selectedIndex !== currentStep.quiz.correctIndex;

  return (
    <section
      aria-label="Quick Check"
      className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)] p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Quick Check
        </h2>
        <div className="flex items-baseline gap-2 text-sm">
          <span className="text-[var(--text-muted)]">Mastery</span>
          <span className="font-mono font-semibold tabular-nums text-[var(--success)]">
            {masteryPct}%
          </span>
        </div>
      </div>

      <div className="mt-3">
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-light)]"
          role="progressbar"
          aria-valuenow={masteryPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Lesson mastery progress"
        >
          <div
            className="h-full rounded-full bg-[var(--success)] transition-[width] duration-300 ease-out"
            style={{ width: `${masteryPct}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-[var(--text-muted)]">
          {completedStepIds.length} of {steps.length} checks completed
        </p>
      </div>

      <div className="mt-4 border-t border-[var(--border-main)] pt-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Step {safeIndex + 1}: {currentStep.title}
        </p>
        <p className="mt-1.5 text-[15px] font-medium leading-relaxed text-[var(--text-primary)]">
          {currentStep.quiz.question}
        </p>

        <div className="mt-3 grid gap-2.5">
          {currentStep.quiz.options.map((option, index) => {
            const isCorrectChoice =
              (selectedIndex === index &&
                index === currentStep.quiz.correctIndex) ||
              (isCompleted && index === currentStep.quiz.correctIndex);
            const isWrongChoice =
              selectedIndex === index && index !== currentStep.quiz.correctIndex;

            return (
              <button
                key={`${currentStep.id}-opt-${index}`}
                type="button"
                onClick={() => handleSelectOption(index)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors ${
                  isCorrectChoice
                    ? 'bg-[rgba(116,189,151,0.16)] text-[var(--text-primary)] ring-1 ring-inset ring-[var(--success)]'
                    : isWrongChoice
                      ? 'bg-[rgba(219,128,144,0.14)] text-[var(--text-primary)] ring-1 ring-inset ring-[var(--error)]'
                      : 'bg-[var(--bg-light)] text-[var(--text-secondary)] hover:bg-[#2f2f2f] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="leading-snug">{option}</span>
                {isCorrectChoice && (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[var(--success)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {answeredCorrectly && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-[rgba(116,189,151,0.1)] px-3.5 py-2.5 text-sm text-[var(--success)]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--success)]">Nice work. </span>
              {currentStep.quiz.explanation}
            </p>
          </div>
        )}

        {answeredWrong && (
          <p className="mt-3 rounded-xl bg-[rgba(219,128,144,0.1)] px-3.5 py-2.5 text-sm text-[var(--error)]">
            Not quite — give another answer a try.
          </p>
        )}
      </div>
    </section>
  );
}
