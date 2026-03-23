"use client";

import type { Edge, Node } from "reactflow";
import ReactFlow, { Background, Controls, MarkerType } from "reactflow";
import "reactflow/dist/style.css";

const nodeBaseStyle = {
  background: "rgba(15, 23, 42, 0.95)",
  border: "1px solid rgba(56, 189, 248, 0.5)",
  borderRadius: "12px",
  color: "#e2e8f0",
  padding: "6px 10px",
  fontSize: 12,
  boxShadow: "0 0 24px rgba(34, 211, 238, 0.15)",
};

const nodes: Node[] = [
  { id: "landing", position: { x: 0, y: 120 }, data: { label: "Landing" }, style: nodeBaseStyle },
  { id: "track", position: { x: 170, y: 120 }, data: { label: "Track API" }, style: nodeBaseStyle },
  { id: "pixel", position: { x: 340, y: 35 }, data: { label: "Pixel Events" }, style: nodeBaseStyle },
  { id: "webhook", position: { x: 340, y: 205 }, data: { label: "Sales Webhook" }, style: nodeBaseStyle },
  { id: "sales", position: { x: 530, y: 120 }, data: { label: "Sales Table" }, style: nodeBaseStyle },
  {
    id: "engine",
    position: { x: 720, y: 120 },
    data: { label: "Decision Engine" },
    style: nodeBaseStyle,
  },
  {
    id: "dashboard",
    position: { x: 930, y: 120 },
    data: { label: "Dashboard" },
    style: nodeBaseStyle,
  },
];

const edges: Edge[] = [
  {
    id: "e1",
    source: "landing",
    target: "track",
    animated: true,
    style: { stroke: "#22d3ee", strokeWidth: 2.5 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#22d3ee" },
  },
  {
    id: "e2",
    source: "track",
    target: "pixel",
    animated: true,
    style: { stroke: "#38bdf8", strokeWidth: 2.2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#38bdf8" },
  },
  {
    id: "e3",
    source: "track",
    target: "webhook",
    animated: true,
    style: { stroke: "#facc15", strokeWidth: 2.2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#facc15" },
  },
  {
    id: "e4",
    source: "pixel",
    target: "sales",
    animated: true,
    style: { stroke: "#38bdf8", strokeWidth: 2.2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#38bdf8" },
  },
  {
    id: "e5",
    source: "webhook",
    target: "sales",
    animated: true,
    style: { stroke: "#facc15", strokeWidth: 2.2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#facc15" },
  },
  {
    id: "e6",
    source: "sales",
    target: "engine",
    animated: true,
    style: { stroke: "#4ade80", strokeWidth: 2.5 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#4ade80" },
  },
  {
    id: "e7",
    source: "engine",
    target: "dashboard",
    animated: true,
    style: { stroke: "#a78bfa", strokeWidth: 2.5 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#a78bfa" },
  },
];

export default function PipelineGraph() {
  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_35px_rgba(14,165,233,0.14)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">Pipeline Graph</h2>
      <div className="mt-4 h-[350px] rounded-xl border border-slate-700/80 bg-slate-950/80">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          panOnDrag={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#164e63" gap={22} size={1.1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </section>
  );
}
