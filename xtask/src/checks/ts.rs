use oxc_allocator::Allocator;
use oxc_ast::ast::{
    BindingProperty, CallExpression, Expression, IdentifierReference, ImportDeclaration,
    ImportExpression, ImportSpecifier, NewExpression, ObjectProperty, StaticMemberExpression,
    TSAnyKeyword,
};
use oxc_ast_visit::{Visit, walk};
use oxc_parser::Parser;
use oxc_span::SourceType;

pub struct TsComment {
    pub offset: usize,
    pub text: String,
}

pub struct Named {
    pub name: String,
    pub offset: usize,
}

pub struct RuleSetting {
    pub name: String,
    pub is_error: bool,
}

#[derive(Default)]
pub struct TsFacts {
    pub comments: Vec<TsComment>,
    pub any_offsets: Vec<usize>,
    pub calls: Vec<Named>,
    pub mentions: Vec<Named>,
    pub constructions: Vec<Named>,
    pub imports: Vec<Named>,
    pub rule_settings: Vec<RuleSetting>,
}

#[derive(Default)]
struct Finder {
    facts: TsFacts,
}

impl Finder {
    fn mention(&mut self, name: &str, offset: u32) {
        self.facts.mentions.push(Named {
            name: name.to_owned(),
            offset: offset as usize,
        });
    }
}

fn callee_name(callee: &Expression) -> Option<String> {
    match callee {
        Expression::Identifier(id) => Some(id.name.to_string()),
        Expression::StaticMemberExpression(member) => Some(member.property.name.to_string()),
        _ => None,
    }
}

fn error_level(value: &Expression) -> bool {
    match value {
        Expression::StringLiteral(s) => s.value.as_str() == Some("error"),
        Expression::NumericLiteral(n) => (n.value - 2.0).abs() < f64::EPSILON,
        Expression::ArrayExpression(array) => array
            .elements
            .first()
            .and_then(|e| e.as_expression())
            .is_some_and(error_level),
        _ => false,
    }
}

impl<'a> Visit<'a> for Finder {
    fn visit_ts_any_keyword(&mut self, keyword: &TSAnyKeyword) {
        self.facts.any_offsets.push(keyword.span.start as usize);
    }

    fn visit_call_expression(&mut self, call: &CallExpression<'a>) {
        let offset = call.span.start as usize;
        if let Some(name) = callee_name(&call.callee) {
            if name == "require"
                && let Some(Expression::StringLiteral(s)) =
                    call.arguments.first().and_then(|a| a.as_expression())
            {
                self.facts.imports.push(Named {
                    name: s.value.as_str().unwrap_or_default().to_owned(),
                    offset,
                });
            }
            self.facts.calls.push(Named { name, offset });
        }
        walk::walk_call_expression(self, call);
    }

    fn visit_identifier_reference(&mut self, identifier: &IdentifierReference<'a>) {
        self.mention(identifier.name.as_str(), identifier.span.start);
    }

    fn visit_static_member_expression(&mut self, member: &StaticMemberExpression<'a>) {
        self.mention(member.property.name.as_str(), member.property.span.start);
        walk::walk_static_member_expression(self, member);
    }

    fn visit_import_specifier(&mut self, specifier: &ImportSpecifier<'a>) {
        if specifier.imported.name() != specifier.local.name {
            let imported = specifier.imported.name().to_string();
            self.mention(&imported, specifier.span.start);
        }
        walk::walk_import_specifier(self, specifier);
    }

    fn visit_binding_property(&mut self, property: &BindingProperty<'a>) {
        if let Some(name) = property
            .key
            .static_name()
            .and_then(|n| n.as_str().map(str::to_owned))
        {
            self.mention(&name, property.span.start);
        }
        walk::walk_binding_property(self, property);
    }

    fn visit_new_expression(&mut self, expression: &NewExpression<'a>) {
        if let Some(name) = callee_name(&expression.callee) {
            self.facts.constructions.push(Named {
                name,
                offset: expression.span.start as usize,
            });
        }
        walk::walk_new_expression(self, expression);
    }

    fn visit_import_declaration(&mut self, declaration: &ImportDeclaration<'a>) {
        self.facts.imports.push(Named {
            name: declaration
                .source
                .value
                .as_str()
                .unwrap_or_default()
                .to_owned(),
            offset: declaration.span.start as usize,
        });
        walk::walk_import_declaration(self, declaration);
    }

    fn visit_import_expression(&mut self, expression: &ImportExpression<'a>) {
        if let Expression::StringLiteral(s) = &expression.source {
            self.facts.imports.push(Named {
                name: s.value.as_str().unwrap_or_default().to_owned(),
                offset: expression.span.start as usize,
            });
        }
        walk::walk_import_expression(self, expression);
    }

    fn visit_object_property(&mut self, property: &ObjectProperty<'a>) {
        if let Some(name) = property
            .key
            .static_name()
            .and_then(|n| n.as_str().map(str::to_owned))
        {
            self.facts.rule_settings.push(RuleSetting {
                name,
                is_error: error_level(&property.value),
            });
        }
        walk::walk_object_property(self, property);
    }
}

pub fn analyze(rel: &str, text: &str) -> Result<TsFacts, String> {
    let source_type = SourceType::from_path(rel).map_err(|e| e.to_string())?;
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, text, source_type).parse();
    if let Some(error) = parsed.diagnostics.errors().next() {
        return Err(error.to_string());
    }
    if parsed.fatal_error {
        return Err("parser gave up".to_owned());
    }
    let comments: Vec<TsComment> = parsed
        .program
        .comments
        .iter()
        .map(|c| TsComment {
            offset: c.span.start as usize,
            text: text[c.span.start as usize..c.span.end as usize].to_owned(),
        })
        .collect();
    let mut finder = Finder::default();
    finder.visit_program(&parsed.program);
    finder.facts.comments = comments;
    Ok(finder.facts)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn urls_in_strings_templates_and_regexes_are_not_comments() {
        let source = "const a = 'http://x.y';\nconst b = `//${a}`;\nconst c = /\\/\\//;\nconst d = <a href=\"//x\">//y</a>;\n";
        let facts = analyze("x.tsx", source).unwrap();
        assert!(facts.comments.is_empty());
    }

    #[test]
    fn real_comments_are_found_with_their_offsets() {
        let facts = analyze("x.ts", "const a = 1; // note\n/* block */ const b = 2;\n").unwrap();
        let texts: Vec<&str> = facts.comments.iter().map(|c| c.text.as_str()).collect();
        assert_eq!(texts, ["// note", "/* block */"]);
        assert_eq!(facts.comments[0].offset, 13);
    }

    #[test]
    fn any_keywords_are_found_but_identifiers_named_any_are_not() {
        let facts = analyze(
            "x.ts",
            "const a: any = 1; const any = 2; type T = Array<any>;",
        )
        .unwrap();
        assert_eq!(facts.any_offsets.len(), 2);
    }

    #[test]
    fn calls_imports_constructions_and_rule_levels_are_collected() {
        let source = "import x from 'react-router';\nconst y = await import('swr');\nuseEffect(() => {});\nwindow.setTimeout(f, 1);\nnew XMLHttpRequest();\nexport default { rules: { 'react-hooks/rules-of-hooks': 'error', 'a/b': ['warn', 1], 'c/d': 2 } };\n";
        let facts = analyze("x.ts", source).unwrap();
        let names = |v: &[Named]| v.iter().map(|n| n.name.clone()).collect::<Vec<_>>();
        assert_eq!(names(&facts.imports), ["react-router", "swr"]);
        assert_eq!(names(&facts.calls), ["useEffect", "setTimeout"]);
        assert_eq!(names(&facts.constructions), ["XMLHttpRequest"]);
        let level = |n: &str| {
            facts
                .rule_settings
                .iter()
                .find(|r| r.name == n)
                .map(|r| r.is_error)
        };
        assert_eq!(level("react-hooks/rules-of-hooks"), Some(true));
        assert_eq!(level("a/b"), Some(false));
        assert_eq!(level("c/d"), Some(true));
    }

    #[test]
    fn syntax_errors_are_reported() {
        assert!(analyze("x.ts", "const = ;").is_err());
    }
}
