import { useEffect, useState, useCallback, useRef } from "react";
import ForceGraph2D from "react-force-graph-2d";
import { getGraphData, GraphData } from "../../lib/tauri-api";
import {
  useEditorStore,
  selectActiveFilePath,
  selectVaultPath,
  selectIndexVersion,
} from "../../stores/editorStore";
import "./KnowledgeGraph.css";

interface KnowledgeGraphProps {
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

export function KnowledgeGraph({ onOpenFile }: KnowledgeGraphProps) {
  const [data, setData] = useState<GraphData | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 400, height: 400 });

  const activeFilePath = useEditorStore(selectActiveFilePath);
  const vaultPath = useEditorStore(selectVaultPath);
  const indexVersion = useEditorStore(selectIndexVersion);

  // Derive active node id (relative path from vault)
  const activeNodeId =
    activeFilePath && vaultPath && activeFilePath.startsWith(vaultPath)
      ? activeFilePath.slice(vaultPath.length + 1)
      : null;

  // Fetch graph data
  useEffect(() => {
    async function fetchGraph() {
      try {
        const graphData = await getGraphData();
        setData(graphData);
      } catch (err) {
        console.error("Failed to fetch graph data:", err);
      }
    }
    fetchGraph();
  }, [indexVersion]);

  // Track container size
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const handleNodeClick = useCallback(
    (node: GraphNode) => {
      if (vaultPath && node.path) {
        onOpenFile(`${vaultPath}/${node.path}`);
      }
    },
    [vaultPath, onOpenFile],
  );

  const nodeColor = useCallback(
    (node: GraphNode) => {
      return node.id === activeNodeId ? "#f9e2af" : "#89b4fa";
    },
    [activeNodeId],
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
      const radius = isActive ? 5 : 4;
      const fontSize = Math.max(10 / globalScale, 1.5);

      // Draw node circle
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fillStyle = isActive ? "#f9e2af" : "#89b4fa";
      ctx.fill();

      // Draw label
      if (globalScale > 0.7) {
        ctx.font = `${fontSize}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#cdd6f4";
        ctx.fillText(node.title, x, y + radius + 2);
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
      ctx.arc(x, y, 8, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    },
    [],
  );

  if (!data || data.nodes.length === 0) {
    return (
      <div className="knowledge-graph">
        <div className="knowledge-graph-header">
          <span className="knowledge-graph-title">Knowledge Graph</span>
        </div>
        <div className="knowledge-graph-empty">
          {!data ? "Loading..." : "No linked documents found"}
        </div>
      </div>
    );
  }

  return (
    <div className="knowledge-graph">
      <div className="knowledge-graph-header">
        <span className="knowledge-graph-title">Knowledge Graph</span>
        <span className="knowledge-graph-count">
          {data.nodes.length} nodes, {data.links.length} links
        </span>
      </div>
      <div className="knowledge-graph-canvas" ref={containerRef}>
        <ForceGraph2D
          graphData={data as { nodes: GraphNode[]; links: GraphLink[] }}
          width={dimensions.width}
          height={dimensions.height}
          backgroundColor="#1e1e2e"
          nodeId="id"
          linkSource="source"
          linkTarget="target"
          nodeColor={nodeColor}
          nodeCanvasObject={nodeCanvasObject}
          nodeCanvasObjectMode={() => "replace"}
          nodePointerAreaPaint={nodePointerAreaPaint}
          linkColor={() => "#45475a"}
          linkWidth={1}
          onNodeClick={handleNodeClick}
          onNodeDrag={(node) => {
            // Clamp node within visible bounds
            const halfW = dimensions.width / 2;
            const halfH = dimensions.height / 2;
            node.x = Math.max(-halfW, Math.min(halfW, node.x!));
            node.y = Math.max(-halfH, Math.min(halfH, node.y!));
          }}
          cooldownTicks={100}
          enableNodeDrag={true}
          enableZoomInteraction={true}
        />
      </div>
    </div>
  );
}
