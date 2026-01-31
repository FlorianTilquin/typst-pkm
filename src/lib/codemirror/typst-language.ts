import { StreamLanguage, StringStream } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

// Typst builtin functions and keywords
const TYPST_BUILTINS = new Set([
  // Document structure
  "set",
  "show",
  "let",
  "import",
  "include",
  "if",
  "else",
  "for",
  "while",
  "break",
  "continue",
  "return",
  "not",
  "and",
  "or",
  "in",
  "as",
  "none",
  "auto",
  // Text functions
  "text",
  "emph",
  "strong",
  "smallcaps",
  "sub",
  "super",
  "underline",
  "strike",
  "overline",
  "highlight",
  "raw",
  "smartquote",
  "linebreak",
  "parbreak",
  // Math
  "math",
  "equation",
  "lr",
  "mid",
  "abs",
  "norm",
  "floor",
  "ceil",
  "round",
  "sqrt",
  "root",
  "upright",
  "italic",
  "bold",
  "serif",
  "sans",
  "frak",
  "mono",
  "bb",
  "cal",
  "op",
  "limits",
  "scripts",
  "accent",
  "underover",
  "attach",
  "scripts",
  "class",
  "dif",
  "Dif",
  "vec",
  "mat",
  "cases",
  "binom",
  // Layout
  "page",
  "pagebreak",
  "v",
  "h",
  "box",
  "block",
  "stack",
  "grid",
  "columns",
  "colbreak",
  "place",
  "align",
  "pad",
  "repeat",
  "move",
  "scale",
  "rotate",
  "skew",
  "hide",
  "measure",
  "layout",
  "style",
  "context",
  // Structure
  "heading",
  "list",
  "enum",
  "terms",
  "table",
  "figure",
  "outline",
  "par",
  "quote",
  "cite",
  "footnote",
  "ref",
  "link",
  "bibliography",
  "numbering",
  "counter",
  "state",
  "query",
  "locate",
  "selector",
  // Visualize
  "image",
  "line",
  "rect",
  "square",
  "ellipse",
  "circle",
  "polygon",
  "path",
  "gradient",
  "pattern",
  "stroke",
  "fill",
  // Data
  "array",
  "dictionary",
  "str",
  "int",
  "float",
  "bool",
  "type",
  "label",
  "content",
  "datetime",
  "duration",
  "regex",
  "version",
  // Utility
  "panic",
  "assert",
  "eval",
  "repr",
  "range",
  "zip",
  "enumerate",
  "calc",
  "sym",
  "emoji",
  "plugin",
  // String methods (common)
  "len",
  "first",
  "last",
  "at",
  "slice",
  "contains",
  "find",
  "position",
  "match",
  "matches",
  "replace",
  "trim",
  "split",
  "join",
  "rev",
  "sorted",
  "dedup",
  "map",
  "filter",
  "fold",
  "sum",
  "product",
  "any",
  "all",
]);

interface TypstState {
  inMath: boolean;
  inRaw: boolean;
  rawDelimiter: string;
  inString: boolean;
  stringChar: string;
  braceDepth: number;
}

function tokenize(stream: StringStream, state: TypstState): string | null {
  // Handle raw blocks (```...```)
  if (state.inRaw) {
    if (stream.match(state.rawDelimiter)) {
      state.inRaw = false;
      state.rawDelimiter = "";
      return "string";
    }
    stream.next();
    return "string";
  }

  // Handle strings
  if (state.inString) {
    while (!stream.eol()) {
      const ch = stream.next();
      if (ch === "\\") {
        stream.next(); // Skip escaped char
      } else if (ch === state.stringChar) {
        state.inString = false;
        state.stringChar = "";
        break;
      }
    }
    return "string";
  }

  // Skip whitespace
  if (stream.eatSpace()) {
    return null;
  }

  // Line comments
  if (stream.match("//")) {
    stream.skipToEnd();
    return "comment";
  }

  // Block comments
  if (stream.match("/*")) {
    let depth = 1;
    while (!stream.eol() && depth > 0) {
      if (stream.match("/*")) {
        depth++;
      } else if (stream.match("*/")) {
        depth--;
      } else {
        stream.next();
      }
    }
    return "comment";
  }

  // Raw blocks with language
  if (stream.match(/^```\w*/)) {
    state.inRaw = true;
    state.rawDelimiter = "```";
    return "string";
  }

  // Inline raw
  if (stream.match(/^`[^`]*`/)) {
    return "string";
  }

  // Math mode
  if (stream.eat("$")) {
    state.inMath = !state.inMath;
    return "keyword";
  }

  // Strings
  if (stream.eat('"')) {
    state.inString = true;
    state.stringChar = '"';
    return "string";
  }

  // Wiki-links [[...]]
  if (stream.match("[[")) {
    while (!stream.eol()) {
      if (stream.match("]]")) {
        break;
      }
      stream.next();
    }
    return "link";
  }

  // Labels <label>
  if (stream.match(/<[a-zA-Z_][a-zA-Z0-9_-]*>/)) {
    return "labelName";
  }

  // References @ref
  if (stream.match(/@[a-zA-Z_][a-zA-Z0-9_:-]*/)) {
    return "variableName.special";
  }

  // Headings
  if (stream.sol() && stream.match(/^=+\s/)) {
    stream.skipToEnd();
    return "heading";
  }

  // List items
  if (stream.sol() && stream.match(/^[-+]\s/)) {
    return "punctuation";
  }

  // Numbered list
  if (stream.sol() && stream.match(/^\d+\.\s/)) {
    return "punctuation";
  }

  // Term list
  if (stream.sol() && stream.match(/^\/\s/)) {
    return "punctuation";
  }

  // Hash functions/variables #func or #variable
  if (stream.eat("#")) {
    // Check for builtin functions
    const word = stream.match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
    if (word && typeof word !== "boolean") {
      const name = word[0];
      if (TYPST_BUILTINS.has(name)) {
        return "keyword";
      }
      // Check if followed by ( - it's a function call
      if (stream.peek() === "(") {
        return "function";
      }
      return "variableName";
    }
    return "punctuation";
  }

  // Numbers
  if (stream.match(/^-?\d+\.?\d*(em|pt|cm|mm|in|%|fr|deg|rad)?/)) {
    return "number";
  }

  // Hex colors
  if (stream.match(/^#[0-9a-fA-F]{3,8}\b/)) {
    return "color";
  }

  // Operators and punctuation
  if (stream.match(/^[+\-*\/=<>!&|.,:;()[\]{}]/)) {
    return "punctuation";
  }

  // Bold **text**
  if (stream.match(/^\*[^*]+\*/)) {
    return "strong";
  }

  // Emphasis _text_
  if (stream.match(/^_[^_]+_/)) {
    return "emphasis";
  }

  // Regular words
  if (stream.match(/^[a-zA-Z_][a-zA-Z0-9_]*/)) {
    return null;
  }

  // Anything else
  stream.next();
  return null;
}

const typstStreamParser = {
  name: "typst",
  startState: (): TypstState => ({
    inMath: false,
    inRaw: false,
    rawDelimiter: "",
    inString: false,
    stringChar: "",
    braceDepth: 0,
  }),
  token: tokenize,
  languageData: {
    commentTokens: { line: "//", block: { open: "/*", close: "*/" } },
    closeBrackets: { brackets: ["(", "[", "{", '"', "`"] },
  },
};

export const typstLanguage = StreamLanguage.define(typstStreamParser);

// Custom highlight style for Typst
import { HighlightStyle } from "@codemirror/language";

export const typstHighlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: "#cba6f7" }, // Mauve - keywords
  { tag: t.function(t.variableName), color: "#89b4fa" }, // Blue - functions
  { tag: t.variableName, color: "#f5c2e7" }, // Pink - variables
  { tag: t.string, color: "#a6e3a1" }, // Green - strings
  { tag: t.number, color: "#fab387" }, // Peach - numbers
  { tag: t.comment, color: "#6c7086", fontStyle: "italic" }, // Overlay0 - comments
  { tag: t.heading, color: "#f38ba8", fontWeight: "bold" }, // Red - headings
  { tag: t.link, color: "#89dceb", textDecoration: "underline" }, // Sky - links
  { tag: t.labelName, color: "#f9e2af" }, // Yellow - labels
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.punctuation, color: "#9399b2" }, // Overlay2 - punctuation
  { tag: t.special(t.variableName), color: "#94e2d5" }, // Teal - references
]);
