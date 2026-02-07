import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import { Range } from "@codemirror/state";

type WikiLinkCallback = (target: string) => void;

class WikiLinkWidget extends WidgetType {
  constructor(
    private display: string,
    private target: string,
    private onClick: WikiLinkCallback,
  ) {
    super();
  }

  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = "cm-wiki-link";
    span.textContent = this.display;
    span.title = this.target;
    span.addEventListener("mousedown", (e) => {
      e.preventDefault();
      this.onClick(this.target);
    });
    return span;
  }

  eq(other: WikiLinkWidget): boolean {
    return this.display === other.display && this.target === other.target;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

const WIKI_LINK_RE = /\[\[([^\]]+)\]\]/g;

function parseWikiLink(raw: string): { target: string; display: string } {
  const pipeIndex = raw.indexOf("|");
  if (pipeIndex !== -1) {
    return {
      target: raw.slice(0, pipeIndex).trim(),
      display: raw.slice(pipeIndex + 1).trim(),
    };
  }
  // Strip #section for display
  const hashIndex = raw.indexOf("#");
  const display = hashIndex !== -1 ? raw.slice(0, hashIndex).trim() : raw.trim();
  return { target: raw.trim(), display };
}

function buildDecorations(
  view: EditorView,
  onClick: WikiLinkCallback,
): DecorationSet {
  const decorations: Range<Decoration>[] = [];

  for (const { from, to } of view.visibleRanges) {
    const text = view.state.sliceDoc(from, to);
    let match: RegExpExecArray | null;
    WIKI_LINK_RE.lastIndex = 0;

    while ((match = WIKI_LINK_RE.exec(text)) !== null) {
      const start = from + match.index;
      const end = start + match[0].length;

      // Don't replace if cursor is inside the link
      const cursorInside = view.state.selection.ranges.some(
        (r) => r.from >= start && r.to <= end,
      );
      if (cursorInside) continue;

      const { target, display } = parseWikiLink(match[1]);

      decorations.push(
        Decoration.replace({
          widget: new WikiLinkWidget(display, target, onClick),
        }).range(start, end),
      );
    }
  }

  return Decoration.set(decorations, true);
}

export function wikiLinks(onClick: WikiLinkCallback) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private onClick: WikiLinkCallback;

      constructor(view: EditorView) {
        this.onClick = onClick;
        this.decorations = buildDecorations(view, this.onClick);
      }

      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.selectionSet ||
          update.viewportChanged
        ) {
          this.decorations = buildDecorations(update.view, this.onClick);
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    },
  );
}

export const wikiLinkTheme = EditorView.baseTheme({
  ".cm-wiki-link": {
    color: "#89b4fa",
    cursor: "pointer",
    textDecoration: "underline",
    textDecorationStyle: "dotted",
    textUnderlineOffset: "3px",
    borderRadius: "2px",
    padding: "0 2px",
    "&:hover": {
      color: "#b4d0fb",
      backgroundColor: "rgba(137, 180, 250, 0.1)",
    },
  },
});
