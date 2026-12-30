import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuestionBookView } from '../../src/components/QuestionBookView';
import type { Question } from '../../src/types';

function makeQ(id: string, primaryLevel: '6-8' | '9-10' | '11-12', stem: string): Question {
  return {
    id,
    section: 'grammar',
    sectionLabel: 'Grammar',
    subtopic: 'Nouns',
    levels: [primaryLevel],
    primaryLevel,
    difficulty: 'Moderate',
    stem,
    options: { A: 'Alpha', B: 'Beta', C: 'Gamma', D: 'Delta', E: 'Not Attempted' },
    answer: 'B',
    explanation: `Conceptual explanation for ${id}.`,
    sourceRef: 'Wren & Martin',
  } as Question;
}

const SAMPLE: Question[] = [
  makeQ('Q-68-1', '6-8', 'Identify the proper noun in Patna.'),
  makeQ('Q-68-2', '6-8', 'Choose the plural of tooth.'),
  makeQ('Q-910-1', '9-10', 'Spot the collective noun error.'),
  makeQ('Q-1112-1', '11-12', 'Identify the abstract noun usage.'),
];

describe('Interactive Question Book Mode & Class-Wise Sections', () => {
  it('groups unique questions into Classes 6-8, 9-10, and 11-12 sections with dynamic ranges', () => {
    render(
      <QuestionBookView
        questions={SAMPLE}
        answers={{}}
        revealed={{}}
        mode="learning"
        bookmarkedIds={new Set()}
        reportedIds={new Set()}
        onChoose={vi.fn()}
        onToggleBookmark={vi.fn()}
        onReport={vi.fn()}
      />,
    );

    expect(screen.getByText('Classes 6-8')).toBeInTheDocument();
    expect(screen.getByText(/Q1–Q2 · 2 unique Qs/)).toBeInTheDocument();
    expect(screen.getByText('Classes 9-10')).toBeInTheDocument();
    expect(screen.getByText(/Q3–Q3 · 1 unique Qs/)).toBeInTheDocument();
    expect(screen.getByText('Classes 11-12')).toBeInTheDocument();
    expect(screen.getByText(/Q4–Q4 · 1 unique Qs/)).toBeInTheDocument();

    // All 4 unique questions appear continuously without Next Question clicks
    expect(screen.getByText(/Identify the proper noun in Patna/)).toBeInTheDocument();
    expect(screen.getByText(/Identify the abstract noun usage/)).toBeInTheDocument();
  });

  it('shows instant locked green/red feedback and collapsible explanation per question', () => {
    const onChoose = vi.fn();
    render(
      <QuestionBookView
        questions={[SAMPLE[0]]}
        answers={{ 0: 'A' }}
        revealed={{ 0: true }}
        mode="learning"
        bookmarkedIds={new Set()}
        reportedIds={new Set()}
        onChoose={onChoose}
        onToggleBookmark={vi.fn()}
        onReport={vi.fn()}
      />,
    );

    expect(screen.getByText(/Conceptual explanation for Q-68-1/)).toBeInTheDocument();
    const wrongBtn = screen.getByRole('button', { name: /\(A\) Alpha/i });
    const rightBtn = screen.getByRole('button', { name: /\(B\) Beta/i });
    expect(wrongBtn.className).toContain('opt-btn-wrong');
    expect(rightBtn.className).toContain('opt-btn-correct');
    expect(rightBtn).toBeDisabled();

    // Collapse explanation
    fireEvent.click(screen.getByRole('button', { name: /Answer: \(B\)/i }));
    expect(screen.queryByText(/Conceptual explanation for Q-68-1/)).toBeNull();
  });
});
