use regex::Regex;

#[derive(Debug, Clone)]
pub struct TagMatch {
    pub name: String,
    pub line_number: i32,
    #[allow(dead_code)]
    pub column_number: i32,
}

pub fn parse_tags(content: &str) -> Vec<TagMatch> {
    let mut tags = Vec::new();

    // Match #tag patterns
    // Tags can contain letters, numbers, underscores, and hyphens
    // Must start with a letter or underscore
    // Must not be preceded by a word character (to avoid matching URLs, etc.)
    let re = Regex::new(r"(?:^|[^\w])#([a-zA-Z_][a-zA-Z0-9_-]*)").unwrap();

    for (line_idx, line) in content.lines().enumerate() {
        for cap in re.captures_iter(line) {
            let tag_match = cap.get(1).unwrap();
            let tag_name = tag_match.as_str().to_string();

            // Skip if it looks like a Typst function call (e.g., #heading, #text)
            if is_typst_builtin(&tag_name) {
                continue;
            }

            // Skip hex color codes (e.g., #f5f5f5, #333, #aabb00cc)
            if is_hex_color(&tag_name) {
                continue;
            }

            tags.push(TagMatch {
                name: tag_name,
                line_number: (line_idx + 1) as i32,
                column_number: tag_match.start() as i32,
            });
        }
    }

    tags
}

fn is_typst_builtin(name: &str) -> bool {
    // Common Typst built-in functions that should not be treated as tags
    const BUILTINS: &[&str] = &[
        // Document structure
        "set",
        "show",
        "let",
        "import",
        "include",
        // Content functions
        "heading",
        "text",
        "par",
        "block",
        "box",
        "stack",
        "grid",
        "table",
        "figure",
        "image",
        "rect",
        "circle",
        "ellipse",
        "line",
        "polygon",
        "path",
        "place",
        "align",
        "pad",
        "repeat",
        "move",
        "rotate",
        "scale",
        "hide",
        "strike",
        "underline",
        "overline",
        "highlight",
        "smallcaps",
        "lower",
        "upper",
        "emph",
        "strong",
        "sub",
        "super",
        "link",
        "ref",
        "cite",
        "footnote",
        "quote",
        "raw",
        "enum",
        "list",
        "terms",
        // Math
        "math",
        "equation",
        // Page and layout
        "page",
        "pagebreak",
        "colbreak",
        "parbreak",
        "linebreak",
        "v",
        "h",
        "spacing",
        // Metadata
        "metadata",
        "document",
        "locate",
        "query",
        "selector",
        "counter",
        "state",
        "context",
        // Scripting
        "if",
        "else",
        "for",
        "while",
        "return",
        "break",
        "continue",
        "type",
        "repr",
        "panic",
        "assert",
        "eval",
        // Data
        "str",
        "int",
        "float",
        "bool",
        "array",
        "dict",
        "rgb",
        "luma",
        "cmyk",
        "color",
        // Bibliography
        "bibliography",
        "cite",
        // Outline
        "outline",
        // Common package functions (may need to expand)
        "lorem",
    ];

    BUILTINS.contains(&name)
}

fn is_hex_color(name: &str) -> bool {
    let len = name.len();
    // Hex colors are 3, 4, 6, or 8 hex digits
    matches!(len, 3 | 4 | 6 | 8) && name.chars().all(|c| c.is_ascii_hexdigit())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_simple_tag() {
        let content = "This is about #rust programming.";
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 1);
        assert_eq!(tags[0].name, "rust");
        assert_eq!(tags[0].line_number, 1);
    }

    #[test]
    fn test_multiple_tags() {
        let content = "#project #important #todo";
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 3);
        assert_eq!(tags[0].name, "project");
        assert_eq!(tags[1].name, "important");
        assert_eq!(tags[2].name, "todo");
    }

    #[test]
    fn test_tag_with_numbers() {
        let content = "See #v2 and #version3 for updates.";
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 2);
        assert_eq!(tags[0].name, "v2");
        assert_eq!(tags[1].name, "version3");
    }

    #[test]
    fn test_tag_with_underscores() {
        let content = "Check #my_tag and #another_one_here.";
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 2);
        assert_eq!(tags[0].name, "my_tag");
        assert_eq!(tags[1].name, "another_one_here");
    }

    #[test]
    fn test_tag_with_hyphens() {
        let content = "Topics: #machine-learning #deep-learning";
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 2);
        assert_eq!(tags[0].name, "machine-learning");
        assert_eq!(tags[1].name, "deep-learning");
    }

    #[test]
    fn test_ignore_typst_functions() {
        let content = r#"
#set text(size: 12pt)
#heading[Title]
#text[content]
This is a real #tag though.
"#;
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 1);
        assert_eq!(tags[0].name, "tag");
    }

    #[test]
    fn test_tag_at_start_of_line() {
        let content = "#startup idea for the project";
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 1);
        assert_eq!(tags[0].name, "startup");
    }

    #[test]
    fn test_no_tags_in_urls() {
        let content = "Visit https://example.com#section for info.";
        let tags = parse_tags(content);

        // The regex should not match #section since it's preceded by a word char
        assert_eq!(tags.len(), 0);
    }

    #[test]
    fn test_line_numbers() {
        let content = r#"Line 1
#tag1 on line 2
Line 3
#tag2 on line 4"#;
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 2);
        assert_eq!(tags[0].line_number, 2);
        assert_eq!(tags[1].line_number, 4);
    }

    #[test]
    fn test_tags_in_comments() {
        let content = r#"= My Document

// #rust #programming

Some content here.

// Tags: #database #backend
"#;
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 4);
        assert!(tags.iter().any(|t| t.name == "rust"));
        assert!(tags.iter().any(|t| t.name == "programming"));
        assert!(tags.iter().any(|t| t.name == "database"));
        assert!(tags.iter().any(|t| t.name == "backend"));
    }

    #[test]
    fn test_ignore_hex_colors() {
        let content = r##"
#let primary = rgb("#f5f5f5")
#let accent = rgb("#333")
#let bg = rgb("#1e1e2e")
#let alpha = rgb("#aabb00cc")
But #design is a real tag.
"##;
        let tags = parse_tags(content);

        assert_eq!(tags.len(), 1);
        assert_eq!(tags[0].name, "design");
    }

    #[test]
    fn test_real_file_content() {
        let content = r#"= My First Note

// Tags: #rust #programming

This is a note about Rust programming.

You should also check [[note2.typ]]"#;
        let tags = parse_tags(content);

        println!("Found tags: {:?}", tags);
        assert_eq!(tags.len(), 2);
        assert!(tags.iter().any(|t| t.name == "rust"));
        assert!(tags.iter().any(|t| t.name == "programming"));
    }
}
