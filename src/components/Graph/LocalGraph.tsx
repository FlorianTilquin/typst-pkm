import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import ForceGraph2D from "react-force-graph-2d";
import { getGraphData, GraphData } from "../../lib/tauri-api";
import {
  useEditorStore,
  selectActiveFilePath,
  selectVaultPath,
  selectIndexVersion,
} from "../../stores/editorStore";
import "./LocalGraph.css";

interface LocalGraphProps {
  onOpenFile: (path: string) => void;
}

interface GraphNode {
  id: string;
  path: string;
  title: string;
}

interface GraphLink {
  source: string;
  target: string;
}

export function LocalGraph({ onOpenFile }: LocalGraphProps) {
  const [fullData, setFullData] = useState<GraphData | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(250);

  const activeFilePath = useEditorStore(selectActiveFilePath);
  const vaultPath = useEditorStore(selectVaultPath);
  const indexVersion = useEditorStore(selectIndexVersion);

  const activeNodeId =
    activeFilePath && vaultPath && activeFilePath.startsWith(vaultPath)
      ? activeFilePath.slice(vaultPath.length + 1)
      : null;

  // Fetch full graph data
  useEffect(() => {
    async function fetchGraph() {
      try {
        const data = await getGraphData();
        setFullData(data);
      } catch (err) {
        console.error("Failed to fetch graph data:", err);
      }
    }
    fetchGraph();
  }, [indexVersion]);

  // Track container width
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Filter to 1-hop neighborhood of active node
  const localData = useMemo(() => {
    if (!fullData || !activeNodeId) return null;

    const neighborIds = new Set<string>();
    neighborIds.add(activeNodeId);

    for (const link of fullData.links) {
      if (link.source === activeNodeId) neighborIds.add(link.target);
      if (link.target === activeNodeId) neighborIds.add(link.source);
    }

    const nodes = fullData.nodes.filter((n) => neighborIds.has(n.id));
    const links = fullData.links.filter(
      (l) => neighborIds.has(l.source) && neighborIds.has(l.target),
    );

    if (nodes.length <= 1) return null;
    return { nodes, links };
  }, [fullData, activeNodeId]);

  const handleNodeClick = useCallback(
    (node: GraphNode) => {
      if (vaultPath && node.path) {
        onOpenFile(`${vaultPath}/${node.path}`);
      }
    },
    [vaultPath, onOpenFile],
  );

  const nodeCanvasObject = useCallback(
    (
      node: GraphNode & { x?: number; y?: number },
      ctx: CanvasRenderingContext2D,
      globalScale: number,
    ) => {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const isActive = node.id === activeNodeId;
      const radius = isActive ? 4 : 3;
      const fontSize = Math.max(9 / globalScale, 1.5);

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fillStyle = isActive ? "#f9e2af" : "#89b4fa";
      ctx.fill();

      if (globalScale > 0.5) {
        ctx.font = `${fontSize}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#a6adc8";
        ctx.fillText(node.title, x, y + radius + 1);
      }
    },
    [activeNodeId],
  );

  const nodePointerAreaPaint = useCallback(
    (
      node: GraphNode & { x?: number; y?: number },
      color: string,
      ctx: CanvasRenderingContext2D,
    ) => {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    },
    [],
  );

  if (!localData) return null;

  return (
    <div className="local-graph">
      <div className="local-graph-header">
        <span className="local-graph-icon">◉</span>
        <span>Local Graph</span>
        <span className="local-graph-count">{localData.nodes.length}</span>
      </div>
      <div className="local-graph-canvas" ref={containerRef}>
        <ForceGraph2D
          graphData={localData as { nodes: GraphNode[]; links: GraphLink[] }}
          width={width}
          height={180}
          backgroundColor="#1e1e2e"
          nodeId="id"
          linkSource="source"
          linkTarget="target"
          nodeCanvasObject={nodeCanvasObject}
          nodeCanvasObjectMode={() => "replace"}
          nodePointerAreaPaint={nodePointerAreaPaint}
          linkColor={() => "#45475a"}
          linkWidth={0.5}
          onNodeClick={handleNodeClick}
          onNodeDrag={(node) => {
            const halfW = width / 2;
            const halfH = 90;
            node.x = Math.max(-halfW, Math.min(halfW, node.x!));
            node.y = Math.max(-halfH, Math.min(halfH, node.y!));
          }}
          cooldownTicks={60}
          enableNodeDrag={true}
          enableZoomInteraction={true}
        />
      </div>
    </div>
  );
}
