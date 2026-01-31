import {
  CompletionContext,
  CompletionResult,
  Completion,
  autocompletion,
} from "@codemirror/autocomplete";
import { getAllDocuments } from "../tauri-api";

// Typst function completions with documentation
const TYPST_FUNCTIONS: Completion[] = [
  // Text formatting
  { label: "text", type: "function", info: "Style text content", detail: "(body) → content" },
  { label: "emph", type: "function", info: "Emphasize (italicize) content", detail: "(body) → content" },
  { label: "strong", type: "function", info: "Make content bold", detail: "(body) → content" },
  { label: "underline", type: "function", info: "Underline content", detail: "(body) → content" },
  { label: "strike", type: "function", info: "Strike through content", detail: "(body) → content" },
  { label: "overline", type: "function", info: "Add line above content", detail: "(body) → content" },
  { label: "highlight", type: "function", info: "Highlight content with color", detail: "(body) → content" },
  { label: "smallcaps", type: "function", info: "Small capitals", detail: "(body) → content" },
  { label: "sub", type: "function", info: "Subscript", detail: "(body) → content" },
  { label: "super", type: "function", info: "Superscript", detail: "(body) → content" },
  { label: "raw", type: "function", info: "Raw text/code", detail: "(text, lang?) → content" },
  { label: "link", type: "function", info: "Create hyperlink", detail: "(dest, body?) → content" },
  { label: "linebreak", type: "function", info: "Force line break", detail: "() → content" },
  { label: "parbreak", type: "function", info: "Force paragraph break", detail: "() → content" },

  // Layout
  { label: "page", type: "function", info: "Configure page settings", detail: "(..args) → content" },
  { label: "pagebreak", type: "function", info: "Insert page break", detail: "(weak?) → content" },
  { label: "v", type: "function", info: "Vertical spacing", detail: "(amount) → content" },
  { label: "h", type: "function", info: "Horizontal spacing", detail: "(amount) → content" },
  { label: "box", type: "function", info: "Inline container", detail: "(body) → content" },
  { label: "block", type: "function", info: "Block container", detail: "(body) → content" },
  { label: "stack", type: "function", info: "Stack elements", detail: "(dir?, ..children) → content" },
  { label: "grid", type: "function", info: "Grid layout", detail: "(columns?, ..children) → content" },
  { label: "columns", type: "function", info: "Multi-column layout", detail: "(count, body) → content" },
  { label: "colbreak", type: "function", info: "Column break", detail: "() → content" },
  { label: "place", type: "function", info: "Place content absolutely", detail: "(alignment?, body) → content" },
  { label: "align", type: "function", info: "Align content", detail: "(alignment, body) → content" },
  { label: "pad", type: "function", info: "Add padding", detail: "(..args, body) → content" },
  { label: "move", type: "function", info: "Move content", detail: "(dx?, dy?, body) → content" },
  { label: "scale", type: "function", info: "Scale content", detail: "(factor, body) → content" },
  { label: "rotate", type: "function", info: "Rotate content", detail: "(angle, body) → content" },
  { label: "hide", type: "function", info: "Hide content (keep space)", detail: "(body) → content" },
  { label: "repeat", type: "function", info: "Repeat content", detail: "(body) → content" },

  // Structure
  { label: "heading", type: "function", info: "Section heading", detail: "(level?, body) → content" },
  { label: "list", type: "function", info: "Bullet list", detail: "(..items) → content" },
  { label: "enum", type: "function", info: "Numbered list", detail: "(..items) → content" },
  { label: "terms", type: "function", info: "Term list", detail: "(..items) → content" },
  { label: "table", type: "function", info: "Table", detail: "(columns?, ..cells) → content" },
  { label: "figure", type: "function", info: "Figure with caption", detail: "(body, caption?) → content" },
  { label: "outline", type: "function", info: "Table of contents", detail: "(title?, ..args) → content" },
  { label: "par", type: "function", info: "Paragraph settings", detail: "(body) → content" },
  { label: "quote", type: "function", info: "Block quote", detail: "(body) → content" },
  { label: "cite", type: "function", info: "Citation", detail: "(key) → content" },
  { label: "footnote", type: "function", info: "Footnote", detail: "(body) → content" },
  { label: "ref", type: "function", info: "Reference to label", detail: "(target) → content" },
  { label: "bibliography", type: "function", info: "Bibliography", detail: "(path) → content" },

  // Math
  { label: "equation", type: "function", info: "Math equation block", detail: "(body) → content" },
  { label: "sqrt", type: "function", info: "Square root", detail: "(radicand) → content" },
  { label: "root", type: "function", info: "N-th root", detail: "(index, radicand) → content" },
  { label: "frac", type: "function", info: "Fraction", detail: "(num, denom) → content" },
  { label: "vec", type: "function", info: "Vector", detail: "(..elements) → content" },
  { label: "mat", type: "function", info: "Matrix", detail: "(..rows) → content" },
  { label: "cases", type: "function", info: "Cases", detail: "(..branches) → content" },
  { label: "binom", type: "function", info: "Binomial", detail: "(n, k) → content" },
  { label: "abs", type: "function", info: "Absolute value", detail: "(body) → content" },
  { label: "norm", type: "function", info: "Norm", detail: "(body) → content" },
  { label: "floor", type: "function", info: "Floor function", detail: "(body) → content" },
  { label: "ceil", type: "function", info: "Ceiling function", detail: "(body) → content" },
  { label: "round", type: "function", info: "Round function", detail: "(body) → content" },

  // Visualize
  { label: "image", type: "function", info: "Include image", detail: "(path, ..args) → content" },
  { label: "line", type: "function", info: "Draw line", detail: "(start?, end?, ..args) → content" },
  { label: "rect", type: "function", info: "Rectangle", detail: "(width?, height?, ..args) → content" },
  { label: "square", type: "function", info: "Square", detail: "(size?, ..args) → content" },
  { label: "ellipse", type: "function", info: "Ellipse", detail: "(width?, height?, ..args) → content" },
  { label: "circle", type: "function", info: "Circle", detail: "(radius?, ..args) → content" },
  { label: "polygon", type: "function", info: "Polygon", detail: "(..vertices) → content" },
  { label: "path", type: "function", info: "Bezier path", detail: "(..vertices) → content" },

  // Data & utilities
  { label: "numbering", type: "function", info: "Format numbers", detail: "(pattern, ..numbers) → str" },
  { label: "counter", type: "function", info: "Get/create counter", detail: "(key) → counter" },
  { label: "state", type: "function", info: "Mutable state", detail: "(key, init?) → state" },
  { label: "query", type: "function", info: "Query document", detail: "(selector) → array" },
  { label: "locate", type: "function", info: "Get location", detail: "(func) → content" },
  { label: "context", type: "function", info: "Context-dependent content", detail: "(body) → content" },
  { label: "measure", type: "function", info: "Measure content size", detail: "(body) → dictionary" },
  { label: "style", type: "function", info: "Access styles", detail: "(func) → content" },
  { label: "selector", type: "function", info: "Create selector", detail: "(target) → selector" },

  // Control flow
  { label: "if", type: "keyword", info: "Conditional", detail: "condition { ... }" },
  { label: "else", type: "keyword", info: "Else branch", detail: "{ ... }" },
  { label: "for", type: "keyword", info: "For loop", detail: "item in collection { ... }" },
  { label: "while", type: "keyword", info: "While loop", detail: "condition { ... }" },
  { label: "let", type: "keyword", info: "Variable binding", detail: "name = value" },
  { label: "set", type: "keyword", info: "Set rule", detail: "element(..args)" },
  { label: "show", type: "keyword", info: "Show rule", detail: "selector: replacement" },
  { label: "import", type: "keyword", info: "Import module", detail: '"path": items' },
  { label: "include", type: "keyword", info: "Include file", detail: '"path"' },
  { label: "return", type: "keyword", info: "Return value", detail: "value" },
  { label: "break", type: "keyword", info: "Break loop", detail: "" },
  { label: "continue", type: "keyword", info: "Continue loop", detail: "" },

  // Types and values
  { label: "none", type: "constant", info: "No value", detail: "none" },
  { label: "auto", type: "constant", info: "Automatic value", detail: "auto" },
  { label: "true", type: "constant", info: "Boolean true", detail: "bool" },
  { label: "false", type: "constant", info: "Boolean false", detail: "bool" },

  // Type functions
  { label: "type", type: "function", info: "Get type of value", detail: "(value) → type" },
  { label: "repr", type: "function", info: "Debug representation", detail: "(value) → str" },
  { label: "panic", type: "function", info: "Abort with error", detail: "(message) → never" },
  { label: "assert", type: "function", info: "Assert condition", detail: "(condition, message?) → none" },
  { label: "eval", type: "function", info: "Evaluate string as code", detail: "(code) → any" },

  // Modules
  { label: "calc", type: "namespace", info: "Math calculations", detail: "calc.abs, calc.pow, ..." },
  { label: "sym", type: "namespace", info: "Symbols", detail: "sym.alpha, sym.arrow, ..." },
  { label: "emoji", type: "namespace", info: "Emoji", detail: "emoji.face, ..." },

  // Array/string methods (commonly used)
  { label: "len", type: "function", info: "Length of array/string", detail: "(value) → int" },
  { label: "first", type: "function", info: "First element", detail: "(array) → any" },
  { label: "last", type: "function", info: "Last element", detail: "(array) → any" },
  { label: "at", type: "function", info: "Element at index", detail: "(array, index) → any" },
  { label: "slice", type: "function", info: "Slice array/string", detail: "(value, start, end?) → value" },
  { label: "contains", type: "function", info: "Check if contains", detail: "(value, item) → bool" },
  { label: "find", type: "function", info: "Find element", detail: "(array, func) → any" },
  { label: "filter", type: "function", info: "Filter elements", detail: "(array, func) → array" },
  { label: "map", type: "function", info: "Transform elements", detail: "(array, func) → array" },
  { label: "fold", type: "function", info: "Reduce array", detail: "(array, init, func) → any" },
  { label: "join", type: "function", info: "Join array to string", detail: "(array, sep?) → str" },
  { label: "split", type: "function", info: "Split string", detail: "(str, sep) → array" },
  { label: "trim", type: "function", info: "Trim whitespace", detail: "(str) → str" },
  { label: "replace", type: "function", info: "Replace in string", detail: "(str, pattern, replacement) → str" },
  { label: "range", type: "function", info: "Create range", detail: "(start?, end, step?) → array" },
  { label: "zip", type: "function", info: "Zip arrays", detail: "(..arrays) → array" },
  { label: "enumerate", type: "function", info: "Enumerate with index", detail: "(array) → array" },
  { label: "sorted", type: "function", info: "Sort array", detail: "(array) → array" },
  { label: "rev", type: "function", info: "Reverse array", detail: "(array) → array" },
  { label: "sum", type: "function", info: "Sum of array", detail: "(array) → number" },
];

// Cache for document completions
let documentCompletionsCache: Completion[] = [];
let lastCacheUpdate = 0;
const CACHE_TTL = 5000; // 5 seconds

async function getDocumentCompletions(): Promise<Completion[]> {
  const now = Date.now();
  if (now - lastCacheUpdate < CACHE_TTL && documentCompletionsCache.length > 0) {
    return documentCompletionsCache;
  }

  try {
    const documents = await getAllDocuments();
    documentCompletionsCache = documents.map((doc) => ({
      label: doc.title,
      type: "text",
      info: doc.path,
      detail: "Document",
      apply: `[[${doc.title}]]`,
      boost: 1,
    }));
    lastCacheUpdate = now;
  } catch {
    // If fetching fails, return cached or empty
  }

  return documentCompletionsCache;
}

// Typst function completions (after #)
function typstFunctionCompletions(context: CompletionContext): CompletionResult | null {
  // Match # followed by word characters
  const word = context.matchBefore(/#[a-zA-Z_][a-zA-Z0-9_]*/);
  if (!word) return null;

  // Don't complete if it looks like a hex color
  if (/^#[0-9a-fA-F]+$/.test(word.text)) return null;

  const prefix = word.text.slice(1); // Remove #

  const filtered = TYPST_FUNCTIONS.filter((f) =>
    f.label.toLowerCase().startsWith(prefix.toLowerCase())
  );

  return {
    from: word.from + 1, // After the #
    options: filtered,
    validFor: /^[a-zA-Z_][a-zA-Z0-9_]*$/,
  };
}

// Wiki-link completions (after [[)
async function wikiLinkCompletions(context: CompletionContext): Promise<CompletionResult | null> {
  // Match [[ followed by any characters until ]]
  const word = context.matchBefore(/\[\[[^\]|#]*/);
  if (!word) return null;

  const prefix = word.text.slice(2); // Remove [[
  const documents = await getDocumentCompletions();

  const filtered = documents.filter((d) =>
    d.label.toLowerCase().includes(prefix.toLowerCase())
  );

  return {
    from: word.from,
    options: filtered,
    validFor: /^\[\[[^\]|#]*$/,
  };
}

// Combined completion source
async function typstCompletions(context: CompletionContext): Promise<CompletionResult | null> {
  // Check for wiki-links first
  const wikiResult = await wikiLinkCompletions(context);
  if (wikiResult) return wikiResult;

  // Check for Typst functions
  const funcResult = typstFunctionCompletions(context);
  if (funcResult) return funcResult;

  return null;
}

// Export the autocompletion extension
export const typstAutocompletion = autocompletion({
  override: [typstCompletions],
  defaultKeymap: true,
  icons: true,
  optionClass: (completion) => `cm-completion-${completion.type || "text"}`,
});

// Function to manually refresh the document cache
export function refreshDocumentCache(): void {
  lastCacheUpdate = 0;
}
