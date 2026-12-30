import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../storage/db';
import type { AttemptRecord, MockAttempt } from '../types';

export const AnalyticsPage: React.FC = () => {
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [mocks, setMocks] = useState<MockAttempt[]>([]);

  useEffect(() => {
    db.attempts.toArray().then(setAttempts);
    db.mockAttempts.toArray().then(setMocks);
  }, []);

  const secMap: Record<string, { ok: number; total: number }> = {};
  attempts.forEach((a) => {
    if (!secMap[a.section]) secMap[a.section] = { ok: 0, total: 0 };
    secMap[a.section].total += 1;
    if (a.isCorrect) secMap[a.section].ok += 1;
  });
  const secData = Object.entries(secMap).map(([name, v]) => ({
    name,
    accuracy: Math.round((v.ok / v.total) * 100),
    attempts: v.total,
  }));

  const mockData = mocks.map((m, i) => ({
    attempt: `#${i + 1}`,
    score: m.score.meritScore,
    accuracy: m.score.accuracyPercent,
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Progress Analytics</h1>
        <p className="text-xs text-slate-500">All charts are derived purely from your real saved attempts (zero fabricated data).</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <h2 className="text-base font-bold mb-3">Subject-Wise Accuracy (%)</h2>
          {secData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500">Attempt practice questions to see your accuracy chart.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={secData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#0f766e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="text-base font-bold mb-3">Mock Test Merit Score Trend (/120)</h2>
          {mockData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500">Complete a mock test to track your score trend.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mockData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="attempt" />
                  <YAxis domain={[0, 120]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="score" stroke="#1b3b6f" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
