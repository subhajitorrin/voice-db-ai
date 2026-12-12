'use client';

import React, { useEffect, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Database, KeyRound, Link2, Table2 } from 'lucide-react';
import type { TableSchema } from '@/types';

type TableNodeData = {
  table: TableSchema;
};

function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
  const { table } = data;
  return (
    <div className="min-w-[230px] max-w-[280px] overflow-hidden rounded-xl border border-[#262626] bg-[#111111] shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
      <Handle id="left-target" type="target" position={Position.Left} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />
      <Handle id="left-source" type="source" position={Position.Left} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />
      <Handle id="right-target" type="target" position={Position.Right} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />
      <Handle id="right-source" type="source" position={Position.Right} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />
      <Handle id="top-target" type="target" position={Position.Top} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />
      <Handle id="top-source" type="source" position={Position.Top} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />
      <Handle id="bottom-target" type="target" position={Position.Bottom} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />
      <Handle id="bottom-source" type="source" position={Position.Bottom} className="!h-2.5 !w-2.5 !border-[#23784F] !bg-[#111111]" />

      {/* Table Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#262626] bg-[#171717] px-3 py-2">
        <div className="flex items-center gap-1.5 truncate">
          <Table2 className="h-3.5 w-3.5 shrink-0 text-[#67B98B]" />
          <span className="truncate text-xs font-semibold text-[#FFFFFF]">{table.name}</span>
        </div>
        {typeof table.rowCount === 'number' && (
          <span className="shrink-0 rounded-full border border-[#262626] bg-[#111111] px-2 py-0.5 text-[10px] font-mono text-[#A1A1AA]">
            {table.rowCount}
          </span>
        )}
      </div>

      {/* Columns */}
      <div className="divide-y divide-[#1D1D1D] px-2 py-1">
        {table.columns.slice(0, 14).map((col) => (
          <div key={col.name} className="flex items-center justify-between gap-3 py-1 px-1 text-[11px]">
            <div className="flex items-center gap-1.5 truncate">
              {col.isPrimaryKey ? (
                <KeyRound className="h-3 w-3 shrink-0 text-[#F4AE29]" />
              ) : col.isForeignKey || col.references ? (
                <Link2 className="h-3 w-3 shrink-0 text-[#67B98B]" />
              ) : (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3F3F46] ml-0.5 mr-1" />
              )}
              <span className="truncate text-[#E4E4E7]">{col.name}</span>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-[#71717A]">{col.type}</span>
          </div>
        ))}
        {table.columns.length > 14 && (
          <div className="py-1 px-1 text-[10px] text-[#71717A]">
            +{table.columns.length - 14} more columns
          </div>
        )}
      </div>
    </div>
  );
}

const nodeTypes = { tableNode: TableNode };

function estimateNodeHeight(table: TableSchema): number {
  const visibleCols = Math.min(table.columns.length, 14);
  const extraRow = table.columns.length > 14 ? 24 : 0;
  return 44 + visibleCols * 26 + extraRow + 16;
}

function getBestHandles(
  sourcePos: { x: number; y: number },
  targetPos: { x: number; y: number }
): { sourceHandle: string; targetHandle: string } {
  const dx = targetPos.x - sourcePos.x;
  const dy = targetPos.y - sourcePos.y;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: 'right-source', targetHandle: 'left-target' }
      : { sourceHandle: 'left-source', targetHandle: 'right-target' };
  }
  return dy >= 0
    ? { sourceHandle: 'bottom-source', targetHandle: 'top-target' }
    : { sourceHandle: 'top-source', targetHandle: 'bottom-target' };
}

export function SchemaVisualizer({
  tables,
  databaseName,
}: {
  tables: TableSchema[];
  databaseName?: string;
}) {
  const { layoutNodes, layoutEdges } = useMemo(() => {
    const tableNameSet = new Set(tables.map((t) => t.name));
    const deps = new Map<string, string[]>();

    for (const table of tables) {
      const refs: string[] = [];
      for (const col of table.columns) {
        if (col.references) {
          const refObj = col.references as unknown;
          const targetTable =
            typeof refObj === 'string'
              ? refObj.split('.')[0]
              : typeof refObj === 'object' && refObj !== null && 'table' in refObj
              ? String((refObj as { table: string }).table)
              : '';
          if (targetTable && tableNameSet.has(targetTable) && targetTable !== table.name) {
            refs.push(targetTable);
          }
        }
      }
      deps.set(table.name, refs);
    }

    // Compute topological layer (referenced tables on the left, referencing tables to the right)
    const layerCache = new Map<string, number>();
    const visiting = new Set<string>();

    const getLayer = (name: string): number => {
      if (layerCache.has(name)) return layerCache.get(name)!;
      if (visiting.has(name)) return 0; // break cycles
      visiting.add(name);
      const refs = deps.get(name) ?? [];
      const layer = refs.length === 0 ? 0 : Math.max(...refs.map(getLayer)) + 1;
      visiting.delete(name);
      layerCache.set(name, layer);
      return layer;
    };

    const layers = new Map<number, TableSchema[]>();
    for (const table of tables) {
      const layer = getLayer(table.name);
      const group = layers.get(layer) ?? [];
      group.push(table);
      layers.set(layer, group);
    }

    const xGap = 420;
    const yGap = 80;
    const sortedLayerKeys = Array.from(layers.keys()).sort((a, b) => a - b);

    // Compute total height of each layer to vertically center them
    const layerHeights = new Map<number, number>();
    let maxLayerHeight = 0;
    for (const key of sortedLayerKeys) {
      const group = layers.get(key)!;
      const totalH =
        group.reduce((sum, t) => sum + estimateNodeHeight(t), 0) +
        Math.max(0, group.length - 1) * yGap;
      layerHeights.set(key, totalH);
      if (totalH > maxLayerHeight) maxLayerHeight = totalH;
    }

    const posMap = new Map<string, { x: number; y: number }>();
    const builtNodes: Node<TableNodeData>[] = [];

    for (const key of sortedLayerKeys) {
      const group = layers.get(key)!;
      const layerH = layerHeights.get(key)!;
      let currentY = 40 + (maxLayerHeight - layerH) / 2;
      const x = 60 + key * xGap;

      for (const table of group) {
        const pos = { x, y: currentY };
        posMap.set(table.name, pos);
        builtNodes.push({
          id: table.name,
          type: 'tableNode',
          position: pos,
          data: { table },
        });
        currentY += estimateNodeHeight(table) + yGap;
      }
    }

    const builtEdges: Edge[] = [];

    for (const table of tables) {
      for (const col of table.columns) {
        if (col.references) {
          const refObj = col.references as unknown;
          const targetTable =
            typeof refObj === 'string'
              ? refObj.split('.')[0]
              : typeof refObj === 'object' && refObj !== null && 'table' in refObj
              ? String((refObj as { table: string }).table)
              : '';
          const refLabel =
            typeof refObj === 'string'
              ? refObj
              : typeof refObj === 'object' && refObj !== null && 'table' in refObj && 'column' in refObj
              ? `${(refObj as { table: string; column: string }).table}.${(refObj as { table: string; column: string }).column}`
              : targetTable;

          if (targetTable && tableNameSet.has(targetTable) && targetTable !== table.name) {
            const sourcePos = posMap.get(table.name) ?? { x: 0, y: 0 };
            const targetPos = posMap.get(targetTable) ?? { x: 0, y: 0 };
            const { sourceHandle, targetHandle } = getBestHandles(sourcePos, targetPos);

            builtEdges.push({
              id: `${table.name}.${col.name}->${refLabel}`,
              source: table.name,
              target: targetTable,
              sourceHandle,
              targetHandle,
              type: 'smoothstep',
              label: col.name,
              animated: true,
              style: { stroke: '#23784F', strokeWidth: 1.5 },
              labelStyle: { fill: '#A1A1AA', fontSize: 10, fontFamily: 'monospace' },
              labelBgStyle: { fill: '#111111', fillOpacity: 0.9 },
              labelBgPadding: [6, 3],
              labelBgBorderRadius: 4,
              markerEnd: { type: MarkerType.ArrowClosed, color: '#23784F' },
            });
          }
        }
      }
    }

    return { layoutNodes: builtNodes, layoutEdges: builtEdges };
  }, [tables]);

  const [nodes, setNodes, onNodesChange] = useNodesState(layoutNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutEdges);

  useEffect(() => {
    setNodes(layoutNodes);
    setEdges(layoutEdges);
  }, [layoutNodes, layoutEdges, setNodes, setEdges]);

  const isConnected = Boolean(databaseName);

  if (!tables.length) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#000000] text-center px-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#262626] bg-[#111111] mb-3">
          <Database className="h-5 w-5 text-[#71717A]" />
        </div>
        <p className="text-sm font-medium text-[#E4E4E7]">
          {isConnected ? 'No tables present in the database' : 'No schema loaded'}
        </p>
        <p className="mt-1 text-xs text-[#71717A]">
          {isConnected
            ? 'Create a table in your PostgreSQL database to visualize its schema and relationships.'
            : 'Connect a PostgreSQL database to visualize tables and relationships.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[#000000]">
      <div className="pointer-events-none absolute left-4 top-4 z-10 inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#111111]/90 px-3 py-1 text-[11px] text-[#A1A1AA] backdrop-blur">
        <Database className="h-3.5 w-3.5 text-[#67B98B]" />
        <span className="font-medium text-[#FFFFFF]">{databaseName ?? 'Schema'}</span>
        <span>·</span>
        <span>{tables.length} tables</span>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
      >
        <Background color="#262626" gap={20} size={1} />
        <Controls className="!border-[#262626] !bg-[#111111] !text-[#FFFFFF]" />
        <MiniMap
          nodeColor="#171717"
          maskColor="rgba(0, 0, 0, 0.7)"
          className="!border !border-[#262626] !bg-[#0A0A0A]"
        />
      </ReactFlow>
    </div>
  );
}
