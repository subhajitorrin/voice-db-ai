'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Trash2, X } from 'lucide-react';
import type { DatabaseConnection, TableSchema } from '@/types';
import { executeDatabaseSql } from '@/services/database-service';
import { formatNumber } from '@/lib/utils';

interface DropTablesModalProps {
  isOpen: boolean;
  onClose: () => void;
  tables: TableSchema[];
  database: DatabaseConnection | null;
  onDropped: (droppedTableNames: string[]) => Promise<void> | void;
}

function quoteIdentifier(ident: string): string {
  return `"${ident.replace(/"/g, '""')}"`;
}

export function DropTablesModal({
  isOpen,
  onClose,
  tables,
  database,
  onDropped,
}: DropTablesModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [cascade, setCascade] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const selectedTables = useMemo(
    () => tables.filter((t) => selected.has(`${t.schema}.${t.name}`)),
    [tables, selected]
  );

  const sqlPreview = useMemo(() => {
    if (selectedTables.length === 0) return '';
    const targets = selectedTables
      .map((t) => `${quoteIdentifier(t.schema)}.${quoteIdentifier(t.name)}`)
      .join(', ');
    return `DROP TABLE IF EXISTS ${targets}${cascade ? ' CASCADE' : ''};`;
  }, [selectedTables, cascade]);

  if (!isOpen) return null;

  const allSelected = tables.length > 0 && selected.size === tables.length;

  const toggleTable = (key: string) => {
    setError(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleAll = () => {
    setError(null);
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(tables.map((t) => `${t.schema}.${t.name}`)));
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setSelected(new Set());
    setError(null);
    onClose();
  };

  const handleDrop = async () => {
    if (selectedTables.length === 0 || !sqlPreview) return;
    setSubmitting(true);
    setError(null);

    const res = await executeDatabaseSql({
      sql: sqlPreview,
      database,
      readOnly: false,
    });

    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    const droppedNames = selectedTables.map((t) => t.name);
    setSelected(new Set());
    await onDropped(droppedNames);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-[#262626] bg-[#0A0A0A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#262626] bg-[#111111] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-900/50 bg-red-950/40">
              <Trash2 className="h-3.5 w-3.5 text-red-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#FFFFFF]">Drop Tables</h2>
              <p className="text-[11px] text-[#71717A]">
                Permanently remove selected tables from {database?.name ?? 'database'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="rounded-lg p-1 text-[#71717A] hover:bg-[#1A1A1A] hover:text-[#FFFFFF] transition-colors disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-900/40 bg-amber-950/20 px-3 py-2.5 text-xs text-amber-200/90">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              This action cannot be undone. All rows and indexes in the selected tables will be
              permanently deleted.
            </span>
          </div>

          {/* Table selection */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[#E4E4E7]">
                Select tables ({selected.size} of {tables.length})
              </span>
              <button
                type="button"
                onClick={toggleAll}
                className="text-[11px] font-medium text-[#67B98B] hover:text-[#86d1a6] transition-colors"
              >
                {allSelected ? 'Deselect all' : 'Select all'}
              </button>
            </div>

            <div className="max-h-56 divide-y divide-[#1D1D1D] overflow-y-auto rounded-lg border border-[#262626] bg-[#111111]">
              {tables.map((t) => {
                const key = `${t.schema}.${t.name}`;
                const isChecked = selected.has(key);
                return (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-center justify-between px-3 py-2 text-xs transition-colors ${
                      isChecked ? 'bg-red-950/20' : 'hover:bg-[#171717]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        onClick={() => toggleTable(key)}
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          isChecked
                            ? 'border-red-500 bg-red-600 text-white'
                            : 'border-[#3F3F46] bg-[#0A0A0A]'
                        }`}
                      >
                        {isChecked && <Check className="h-3 w-3" />}
                      </button>
                      <span className="truncate font-mono text-[#E4E4E7]">
                        {t.schema}.{t.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#71717A]">
                      ~{formatNumber(t.rowCount)} rows
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Cascade toggle */}
          <div className="flex items-center justify-between rounded-lg border border-[#262626] bg-[#111111] px-3.5 py-2.5">
            <div className="pr-3">
              <div className="text-xs font-medium text-[#FFFFFF]">CASCADE</div>
              <div className="text-[11px] text-[#71717A]">
                Automatically drop dependent objects (foreign keys, views, constraints)
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={cascade}
              onClick={() => {
                setCascade((c) => !c);
                setError(null);
              }}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                cascade
                  ? 'border-[#23784F] bg-[#1A5F3D]'
                  : 'border-[#3F3F46] bg-[#27272A]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  cascade ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* SQL Preview */}
          {sqlPreview && (
            <div className="rounded-lg border border-[#262626] bg-[#050505] p-2.5">
              <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-[#71717A]">
                SQL Preview
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-[#A1A1AA]">
                {sqlPreview}
              </pre>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-lg border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#262626] bg-[#111111] px-5 py-3">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="rounded-lg border border-[#262626] bg-[#171717] px-3.5 py-1.5 text-xs font-medium text-[#E4E4E7] hover:bg-[#222222] transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDrop}
            disabled={selectedTables.length === 0 || submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-500 active:bg-red-700 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {submitting
              ? 'Dropping...'
              : `Drop ${selectedTables.length || ''} ${
                  selectedTables.length === 1 ? 'table' : 'tables'
                }`}
          </button>
        </div>
      </div>
    </div>
  );
}
