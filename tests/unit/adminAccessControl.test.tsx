import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AdminRouteGuard } from '../../src/components/AdminRouteGuard';
import { AppLayout } from '../../src/layouts/AppLayout';

describe('Exclusive Admin Access & Fail-Closed UI Security', () => {
  it('blocks unverified role state (fail-closed, zero flash of admin content)', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <AdminRouteGuard isAuthenticated={true} roleChecked={false} userRole="admin">
                <div>SECRET_ADMIN_PORTAL</div>
              </AdminRouteGuard>
            }
          />
          <Route path="/" element={<div>STUDENT_HOME</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('SECRET_ADMIN_PORTAL')).toBeNull();
  });

  it('redirects student away from /admin without mounting admin portal', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <AdminRouteGuard isAuthenticated={true} roleChecked={true} userRole="student">
                <div>SECRET_ADMIN_PORTAL</div>
              </AdminRouteGuard>
            }
          />
          <Route path="/" element={<div>STUDENT_HOME</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('SECRET_ADMIN_PORTAL')).toBeNull();
    expect(screen.getByText('STUDENT_HOME')).toBeInTheDocument();
  });

  it('redirects unauthenticated visitor away from /admin', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <AdminRouteGuard isAuthenticated={false} roleChecked={true} userRole="admin">
                <div>SECRET_ADMIN_PORTAL</div>
              </AdminRouteGuard>
            }
          />
          <Route path="/" element={<div>LOGIN_OR_HOME</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('SECRET_ADMIN_PORTAL')).toBeNull();
    expect(screen.getByText('LOGIN_OR_HOME')).toBeInTheDocument();
  });

  it('allows only verified backend-authorized admin to mount /admin', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <AdminRouteGuard isAuthenticated={true} roleChecked={true} userRole="admin">
                <div>SECRET_ADMIN_PORTAL</div>
              </AdminRouteGuard>
            }
          />
          <Route path="/" element={<div>STUDENT_HOME</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('SECRET_ADMIN_PORTAL')).toBeInTheDocument();
  });

  it('hides Admin CMS link, Admin badge, and view switcher completely from students', () => {
    render(
      <MemoryRouter>
        <AppLayout
          theme="light"
          onThemeChange={() => {}}
          studentName="Test Student"
          userRole="student"
          adminViewMode="admin"
        >
          <div>Content</div>
        </AppLayout>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Admin CMS')).toBeNull();
    expect(screen.queryByText('Admin Portal')).toBeNull();
    expect(screen.queryByText(/· Admin/)).toBeNull();
  });

  it('shows Admin Portal toggle exclusively to verified admin and hides Admin CMS while in Student View', () => {
    const { rerender } = render(
      <MemoryRouter>
        <AppLayout
          theme="light"
          onThemeChange={() => {}}
          studentName="Admin User"
          userRole="admin"
          adminViewMode="student"
          onToggleAdminView={() => {}}
        >
          <div>Content</div>
        </AppLayout>
      </MemoryRouter>,
    );
    expect(screen.getByText('Admin Portal')).toBeInTheDocument();
    expect(screen.getByText('Student Portal')).toBeInTheDocument();
    expect(screen.queryByText('Admin CMS')).toBeNull();
    expect(screen.queryByText('Admin Portal Workspace')).toBeNull();

    rerender(
      <MemoryRouter>
        <AppLayout
          theme="light"
          onThemeChange={() => {}}
          studentName="Admin User"
          userRole="admin"
          adminViewMode="admin"
          onToggleAdminView={() => {}}
        >
          <div>Content</div>
        </AppLayout>
      </MemoryRouter>,
    );
    expect(screen.getByText('Admin Portal Workspace')).toBeInTheDocument();
    expect(screen.getByText('Exam Configuration')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Admin User/i })).toBeInTheDocument();
  });
});
