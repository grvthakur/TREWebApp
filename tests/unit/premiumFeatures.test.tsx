import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AccountDropdown } from '../../src/components/AccountDropdown';
import { validateUsername } from '../../src/pages/ProfilePage';
import { classifyAcademicCallout } from '../../src/pages/StudyLessonPage';

describe('Premium Profile, Design System & Digital Textbook Features', () => {
  it('validates username format and blocks reserved usernames', () => {
    expect(validateUsername('')).toBeNull();
    expect(validateUsername('grvthakur')).toBeNull();
    expect(validateUsername('anamika_priya.99')).toBeNull();
    expect(validateUsername('ab')).toMatch(/3–30/);
    expect(validateUsername('bad user!')).toMatch(/letters, numbers/);
    expect(validateUsername('admin')).toMatch(/reserved/i);
    expect(validateUsername('BPSC')).toMatch(/reserved/i);
  });

  it('classifies academic textbook callouts accurately without inventing content', () => {
    expect(classifyAcademicCallout('Definition: A noun names a person, place, or thing.')?.cls).toContain('acad-def');
    expect(classifyAcademicCallout('Rule: Singular subjects take singular verbs.')?.cls).toContain('acad-rule');
    expect(classifyAcademicCallout('Correct: Neither of the boys is present.')?.cls).toContain('acad-ok');
    expect(classifyAcademicCallout('Incorrect: Neither of the boys are present.')?.cls).toContain('acad-err');
    expect(classifyAcademicCallout('Exam Trap: Watch out for collective nouns.')?.cls).toContain('acad-trap');
    expect(classifyAcademicCallout('Exception: Uncountable nouns take no plural.')?.cls).toContain('acad-warn');
    expect(classifyAcademicCallout('Quick Revision: Revise concord rules daily.')?.cls).toContain('acad-rev');
    expect(classifyAcademicCallout('Shakespeare wrote Hamlet around 1600.')).toBeNull();
  });

  it('hides Administrator options inside AccountDropdown from students', () => {
    render(
      <MemoryRouter>
        <AccountDropdown
          displayName="Student User"
          userRole="student"
          onCycleTheme={() => {}}
          onSignOut={() => {}}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('My Profile')).toBeInTheDocument();
    expect(screen.queryByText(/Administrator/)).toBeNull();
    expect(screen.queryByText(/Open Admin Portal/)).toBeNull();
    expect(screen.queryByText(/Switch to Student View/)).toBeNull();
  });

  it('shows Administrator view switcher inside AccountDropdown exclusively for admin', () => {
    render(
      <MemoryRouter>
        <AccountDropdown
          displayName="thakurg457"
          userRole="admin"
          adminViewMode="student"
          onSwitchAdminView={() => {}}
          onCycleTheme={() => {}}
          onSignOut={() => {}}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText(/Administrator/)).toBeInTheDocument();
    expect(screen.getByText('Open Admin Portal')).toBeInTheDocument();
  });
});
