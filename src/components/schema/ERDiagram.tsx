'use client';

import React, { useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { KeyRound, Link2, Table2 } from 'lucide-react';
import { ACME_SCHEMA_TABLES } from '@/data/acme-commerce';
import type { TableSchema } from '@/types';
import { cn, formatNumber } from '@/lib/utils';

type TableNodeData = {
  table: TableSchema;
  selected: boolean;
  onSelect: (name: string) => void;
};

function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
  const { table, selected, onSelect } = data;
  return (
    <div
      onClick={() => onSelect(table.name)}
      className={cn(
        'w-56 overflow-hidden rounded-xl border bg-[#121722] shadow-xl transition-colors cursor-pointer',
        selected ? 'border-[#8B7CFF] ring-1 ring-[#8B7CFF]/40' : 'border-[#242C3A] hover:border-[#39455B]'
      )}
    >
      <Handle type="target" position={Position.Left} className="!bg-[#8B7CFF] !w-2 !h-2 !border-none" />
      <Handle type="source" position={Position.Right} className="!bg-[#32C48D] !w-2 !h-2 !border-none" />

      <div className="flex items-center justify-between border-b border-[#242C3A] bg-[#171D29] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Table2 className="h-3.5 w-3.5 text-[#8B7CFF]" />
          <span className="font-mono text-xs font-semibold text-[#F5F7FA]">{table.name}</span>
        </div>
        <span className="font-mono text-[10px] text-[#929BAB]">{formatNumber(table.rowCount)}</span>
      </div>

      <div className="divide-y divide-[#242C3A]/60 px-3 py-1.5">
        {table.columns.map((col) => (
          <div key={col.name} className="flex items-center justify-between py-1 text-[11px]">
            <span className="flex items-center gap-1.5 font-mono text-[#D1D7E2]">
              {col.isPrimaryKey && <KeyRound className="h-2.5 w-2.5 text-[#F5B84B]" />}
              {col.isForeignKey && <Link2 className="h-2.5 w-2.5 text-[#32C48D]" />}
              {!col.isPrimaryKey && !col.isForeignKey && (
                <span className="h-1 w-1 rounded-full bg-[#4E596B] mx-0.5" />
              )}
              {col.name}
            </span>
            <span className="font-mono text-[10px] text-[#6E788B]">{col.type.split('(')[0]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  customers: { x: 40, y: 40 },
  subscriptions: { x: 40, y: 290 },
  orders: { x: 340, y: 40 },
  payments: { x: 640, y: 40 },
  transactions: { x: 940, y: 40 },
  order_items: { x: 340, y: 290 },
  products: { x: 640, y: 290 },
  categories: { x: 940, y: 290 },
  inventory: { x: 640, y: 520 },
  users: { x: 40, y: 520 },
};

const nodeTypes = { tableNode: TableNode };

export function ERDiagram({
  selectedTable,
  onSelectTable,
}: {
  selectedTable: string;
  onSelectTable: (name: string) => void;
}) {
  const nodes: Node<TableNodeData>[] = useMemo(
    () =>
      ACME_SCHEMA_TABLES.map((table) => ({
        id: table.name,
        type: 'tableNode',
        position: NODE_POSITIONS[table.name] ?? { x: 0, y: 0 },
        data: {
          table,
          selected: table.name === selectedTable,
          onSelect: onSelectTable,
        },
      })),
    [onSelectTable, selectedTable]
  );

  const edges: Edge[] = useMemo(() => {
    const list: Edge[] = [];
    ACME_SCHEMA_TABLES.forEach((tbl) => {
      tbl.columns.forEach((col) => {
        if (col.isForeignKey && col.references) {
          list.push({
            id: `${tbl.name}.${col.name}->${col.references.table}`,
            source: col.references.table,
            target: tbl.name,
            label: `${col.references.column} → ${col.name}`,
            animated: tbl.name === selectedTable || col.references.table === selectedTable,
            style: {
              stroke:
                tbl.name === selectedTable || col.references.table === selectedTable
                  ? '#8B7CFF'
                  : '#39455B',
              strokeWidth: 1.5,
            },
            labelStyle: { fill: '#929BAB', fontSize: 10 },
            labelBgStyle: { fill: '#090B10', fillOpacity: 0.85 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#8B7CFF' },
          });
        }
      });
    });
    return list;
  }, [selectedTable]);

  return (
    <div className="h-[580px] w-full overflow-hidden rounded-xl border border-[#242C3A] bg-[#090B10]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#242C3A" />
        <Controls className="!bg-[#121722] !border-[#242C3A] [&>button]:!bg-[#121722] [&>button]:!border-[#242C3A] [&>button]:!text-[#F5F7FA]" />
        <MiniMap
          nodeColor="#171D29"
          maskColor="rgba(9, 11, 16, 0.78)"
          className="!bg-[#121722] !border !border-[#242C3A]"
        />
      </ReactFlow>
    </div>
  );
}
