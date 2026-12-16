use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

use acloud_office::{Limits, document_report};

fn files(directory: &Path, out: &mut Vec<PathBuf>) {
    for entry in fs::read_dir(directory).into_iter().flatten().flatten() {
        let path = entry.path();
        if path.is_dir() {
            files(&path, out);
        } else if path.extension().and_then(|e| e.to_str()) == Some("docx")
            && !path
                .file_name()
                .is_some_and(|n| n.to_string_lossy().starts_with("~$"))
        {
            out.push(path);
        }
    }
}

fn measure(paths: &[PathBuf]) -> (u64, BTreeMap<String, u64>) {
    let mut editable = 0;
    let mut reasons: BTreeMap<String, u64> = BTreeMap::new();
    for path in paths {
        let Ok(bytes) = fs::read(path) else { continue };
        let Ok(report) = document_report(bytes, &Limits::STANDARD) else {
            continue;
        };
        editable += report.editable;
        for reason in report.refused {
            let key: String = reason.chars().take(70).collect();
            *reasons.entry(key).or_default() += 1;
        }
    }
    (editable, reasons)
}

#[test]
fn nearly_every_ordinary_block_of_the_corpus_is_editable() {
    let mut paths = Vec::new();
    files(
        &Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx"),
        &mut paths,
    );
    let (editable, reasons) = measure(&paths);
    let refused: u64 = reasons.values().sum();
    let share = editable as f64 / (editable + refused) as f64;
    println!(
        "corpus: {editable} editable, {refused} refused ({:.2}% editable)",
        share * 100.0
    );
    let mut sorted: Vec<_> = reasons.into_iter().collect();
    sorted.sort_by_key(|(_, count)| std::cmp::Reverse(*count));
    for (reason, count) in sorted {
        println!("{count:6}  {reason}");
    }
    assert!(
        share > 0.98,
        "only {:.2}% of the blocks are editable",
        share * 100.0
    );
}
