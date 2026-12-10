'use client';

import React, { useState } from 'react';
import { Download, FileJson, FileSpreadsheet, FileText, Plus } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { buildExportPayload } from '@/services/database-service';
import type { ExportFormat, ExportItem } from '@/types';
import { cn, createId, downloadBlob } from '@/lib/utils';

export default function ExportsPage() {
  const { exportsList, addExportItem, activeDatabase, pushToast } = useApp();
  const [formatFilter, setFormatFilter] = useState<'ALL' | ExportFormat>('ALL');

  const filtered = exportsList.filter(
    (e) => formatFilter === 'ALL' || e.format === formatFilter
  );

  const handleDownload = (item: ExportItem) => {
    const payload = buildExportPayload(item.datasetKey, item.format);
    downloadBlob(payload.content, `${item.name}.${item.format.toLowerCase()}`, payload.mimeType);
    pushToast({
      title: `Downloading ${item.name}`,
      description: `${item.format} (${item.recordCount} records) generated locally.`,
      variant: 'success',
    });
  };

  const handleQuickGenerate = (format: ExportFormat) => {
    const item: ExportItem = {
      id: createId('exp'),
      name: `acme_orders_snapshot_${new Date().toISOString().slice(0, 10)}`,
      format,
      sourceQuery: 'SELECT * FROM orders ORDER BY created_at DESC LIMIT 12;',
      recordCount: 12,
      fileSizeLabel: format === 'XLSX' ? '12.4 KB' : '2.3 KB',
      createdAt: 'Just now',
      databaseName: activeDatabase.name,
      datasetKey: 'orders',
    };
    addExportItem(item);
    handleDownload(item);
  };

  const formatBadge = (fmt: ExportFormat) => {
    if (fmt === 'CSV') {
      return {
        icon: FileText,
        cls: 'border-[#32C48D]/30 bg-[#32C48D]/10 text-[#32C48D]',
      };
    }
    if (fmt === 'XLSX') {
      return {
        icon: FileSpreadsheet,
        cls: 'border-[#8B7CFF]/30 bg-[#8B7CFF]/10 text-[#8B7CFF]',
      };
    }
    return {
      icon: FileJson,
      cls: 'border-[#F5B84B]/30 bg-[#F5B84B]/10 text-[#F5B84B]',
    };
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F5F7FA]">Exports</h1>
          <p className="mt-1 text-xs text-[#929BAB]">
            Download query results in CSV, Excel (XLSX), and JSON formats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['CSV', 'XLSX', 'JSON'] as ExportFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => handleQuickGenerate(fmt)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50 transition-colors"
            >
              <Plus className="h-3.5 w-3.5 text-[#8B7CFF]" />
              New {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Format Filter Tabs */}
      <div className="flex items-center gap-2">
        {(['ALL', 'CSV', 'XLSX', 'JSON'] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            onClick={() => setFormatFilter(fmt)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
              formatFilter === fmt
                ? 'border-[#8B7CFF]/40 bg-[#8B7CFF]/15 text-[#F5F7FA]'
                : 'border-[#242C3A] bg-[#121722] text-[#929BAB] hover:text-[#F5F7FA]'
            )}
          >
            {fmt === 'ALL' ? 'All formats' : fmt}
          </button>
        ))}
      </div>

      {/* Export Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((item) => {
          const badge = formatBadge(item.format);
          const Icon = badge.icon;
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-[#242C3A] bg-[#121722] p-5 hover:border-[#344054] transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border', badge.cls)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-mono text-sm font-semibold text-[#F5F7FA]">
                      {item.name}.{item.format.toLowerCase()}
                    </h2>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#929BAB]">
                      {item.sourceQuery}
                    </p>
                  </div>
                </div>
                <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-semibold', badge.cls)}>
                  {item.format}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#242C3A] pt-3.5 text-xs">
                <div className="flex items-center gap-4 text-[#929BAB]">
                  <span>{item.recordCount} records</span>
                  <span className="font-mono">{item.fileSizeLabel}</span>
                  <span>{item.createdAt}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownload(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#171D29] border border-[#242C3A] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50 hover:text-[#8B7CFF] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
