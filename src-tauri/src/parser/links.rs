use regex::Regex;

#[derive(Debug, Clone)]
pub struct WikiLink {
    pub target: String,
    pub display_text: Option<String>,
    #[allow(dead_code)]
    pub section: Option<String>,
    pub line_number: i32,
    pub column_number: i32,
    pub context: Option<String>,
}

pub fn parse_wiki_links(content: &str) -> Vec<WikiLink> {
    let mut links = Vec::new();

    // Pattern matches [[target]], [[target|display]], [[target#section]], [[target#section|display]]
    let re = Regex::new(r"\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]").unwrap();

    for (line_idx, line) in content.lines().enumerate() {
        for cap in re.captures_iter(line) {
            let full_match = cap.get(0).unwrap();
            let target = cap.get(1).map(|m| m.as_str().trim().to_string()).unwrap();
            let section = cap.get(2).map(|m| m.as_str().trim().to_string());
            let display_text = cap.get(3).map(|m| m.as_str().trim().to_string());

            let column = full_match.start() as i32;
            let context = extract_context(line, full_match.start(), full_match.end());

            links.push(WikiLink {
                target,
                display_text,
                section,
                line_number: (line_idx + 1) as i32,
                column_number: column,
                context: Some(context),
            });
        }
    }

    links
}

fn extract_context(line: &str, start: usize, end: usize) -> String {
    let context_chars = 50;

    let ctx_start = start.saturating_sub(context_chars);
    let ctx_end = (end + context_chars).min(line.len());

    let mut context = String::new();

    if ctx_start > 0 {
        context.push_str("...");
    }

    context.push_str(&line[ctx_start..ctx_end]);

    if ctx_end < line.len() {
        context.push_str("...");
    }

    context
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_simple_link() {
        let content = "Check out [[My Note]] for details.";
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 1);
        assert_eq!(links[0].target, "My Note");
        assert_eq!(links[0].display_text, None);
        assert_eq!(links[0].section, None);
        assert_eq!(links[0].line_number, 1);
    }

    #[test]
    fn test_link_with_display() {
        let content = "See [[Some Document|click here]] for more.";
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 1);
        assert_eq!(links[0].target, "Some Document");
        assert_eq!(links[0].display_text, Some("click here".to_string()));
    }

    #[test]
    fn test_link_with_section() {
        let content = "Jump to [[Doc#Introduction]] please.";
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 1);
        assert_eq!(links[0].target, "Doc");
        assert_eq!(links[0].section, Some("Introduction".to_string()));
    }

    #[test]
    fn test_link_with_section_and_display() {
        let content = "Read [[Guide#Setup|the setup section]].";
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 1);
        assert_eq!(links[0].target, "Guide");
        assert_eq!(links[0].section, Some("Setup".to_string()));
        assert_eq!(links[0].display_text, Some("the setup section".to_string()));
    }

    #[test]
    fn test_multiple_links() {
        let content = r#"
First link [[Doc A]].
Second link [[Doc B|B doc]].
Third link [[Doc C#Section]].
"#;
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 3);
        assert_eq!(links[0].target, "Doc A");
        assert_eq!(links[1].target, "Doc B");
        assert_eq!(links[2].target, "Doc C");
    }

    #[test]
    fn test_links_with_paths() {
        let content = "See [[folder/subfolder/note]] for details.";
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 1);
        assert_eq!(links[0].target, "folder/subfolder/note");
    }

    #[test]
    fn test_no_links() {
        let content = "This is plain text without any wiki links.";
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 0);
    }

    #[test]
    fn test_line_numbers() {
        let content = r#"Line 1
Line 2 with [[Link A]]
Line 3
Line 4 with [[Link B]]"#;
        let links = parse_wiki_links(content);

        assert_eq!(links.len(), 2);
        assert_eq!(links[0].line_number, 2);
        assert_eq!(links[1].line_number, 4);
    }
}
