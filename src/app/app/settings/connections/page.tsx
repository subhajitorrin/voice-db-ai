'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Database, Loader2, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { testPostgresConnection } from '@/services/database-service';
import type { DatabaseConnection } from '@/types';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';

export default function ConnectionsSettingsPage() {
  const { databases, updateDatabase, removeDatabase, pushToast } = useApp();
  const [testingId, setTestingId] = useState<string | null>(null);
  const [editingDb, setEditingDb] = useState<DatabaseConnection | null>(null);
  const [editName, setEditName] = useState('');
  const [editReadOnly, setEditReadOnly] = useState(false);

  const handleTest = async (db: DatabaseConnection) => {
    setTestingId(db.id);
    const res = await testPostgresConnection({
      host: db.host,
      port: db.port,
      database: db.database,
      username: db.username,
      sslMode: db.sslMode,
    });
    setTestingId(null);
    if (res.ok) {
      updateDatabase(db.id, { latencyMs: res.latencyMs, lastSyncedAt: 'Just now' });
      pushToast({
        title: `${db.name} verified`,
        description: `Handshake succeeded in ${res.latencyMs}ms.`,
        variant: 'success',
      });
    } else {
      pushToast({ title: 'Connection error', description: res.error, variant: 'error' });
    }
  };

  const openEdit = (db: DatabaseConnection) => {
    setEditingDb(db);
    setEditName(db.name);
    setEditReadOnly(db.readOnly);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDb) return;
    updateDatabase(editingDb.id, { name: editName, readOnly: editReadOnly });
    setEditingDb(null);
    pushToast({ title: 'Connection updated', variant: 'success' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Connected PostgreSQL Databases</h2>
          <p className="text-xs text-[#929BAB]">
            Manage TLS endpoints and read-only guardrails. Stored passwords are never exposed.
          </p>
        </div>
        <Link
          href="/onboarding"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#7968F5]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add database
        </Link>
      </div>

      <div className="space-y-3">
        {databases.map((db) => (
          <div
            key={db.id}
            className="flex flex-col justify-between gap-4 rounded-xl border border-[#242C3A] bg-[#121722] p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#242C3A] bg-[#171D29] text-[#8B7CFF]">
                <Database className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#F5F7FA]">{db.name}</span>
                  <ConnectionStatus status={db.status} latencyMs={db.latencyMs} />
                  {db.readOnly && (
                    <span className="rounded bg-[#171D29] px-2 py-0.5 text-[10px] font-medium text-[#929BAB]">
                      Read-only
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-xs text-[#929BAB]">
                  {db.username}@{db.host}:{db.port}/{db.database} · sslmode={db.sslMode}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={testingId === db.id}
                onClick={() => handleTest(db)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#171D29] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
              >
                {testingId === db.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 text-[#929BAB]" />
                )}
                Test
              </button>
              <button
                type="button"
                onClick={() => openEdit(db)}
                className="rounded-lg border border-[#242C3A] bg-[#171D29] p-1.5 text-[#929BAB] hover:text-[#F5F7FA]"
                aria-label="Edit connection"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={databases.length <= 1}
                onClick={() => {
                  removeDatabase(db.id);
                  pushToast({ title: `Removed ${db.name}`, variant: 'info' });
                }}
                className="rounded-lg border border-[#242C3A] bg-[#171D29] p-1.5 text-[#929BAB] hover:text-[#F06B75] disabled:opacity-40"
                aria-label="Remove connection"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editingDb && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70" onClick={() => setEditingDb(null)} />
          <form
            onSubmit={saveEdit}
            className="relative z-10 w-full max-w-md rounded-xl border border-[#242C3A] bg-[#121722] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F5F7FA]">Edit connection</h3>
              <button
                type="button"
                onClick={() => setEditingDb(null)}
                className="text-[#929BAB] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#D1D7E2]">Display name</label>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#D1D7E2] cursor-pointer">
              <input
                type="checkbox"
                checked={editReadOnly}
                onChange={(e) => setEditReadOnly(e.target.checked)}
                className="accent-[#8B7CFF]"
              />
              Enforce read-only mode on this connection
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDb(null)}
                className="rounded-lg border border-[#242C3A] bg-[#171D29] px-3.5 py-2 text-xs text-[#F5F7FA]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
