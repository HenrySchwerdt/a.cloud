#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Quirks {
    pub hide_condstore: bool,
}

const TABLE: [(&str, Quirks); 1] = [(
    "microsoft office 365",
    Quirks {
        hide_condstore: false,
    },
)];

pub fn for_client(name: &str) -> Quirks {
    let lowered = name.to_ascii_lowercase();
    TABLE
        .iter()
        .find(|(needle, _)| lowered.contains(needle))
        .map_or_else(Quirks::default, |(_, quirks)| *quirks)
}
