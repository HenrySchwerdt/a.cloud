use acloud_api::{
    SearchAnswer, SearchChip, SearchDateCount, SearchFacets, SearchGroup, SearchHit, SearchKind,
    SearchKindCount, SearchPersonCount, SearchSnippet,
};
use acloud_core::search::operators::Chip;
use acloud_core::search::{Answer, Group, Hit, Kind, Target};
use percent_encoding::{NON_ALPHANUMERIC, utf8_percent_encode};

pub const fn kind(kind: Kind) -> SearchKind {
    match kind {
        Kind::File => SearchKind::File,
        Kind::Wiki => SearchKind::Wiki,
        Kind::Issue => SearchKind::Issue,
        Kind::Mail => SearchKind::Mail,
        Kind::Chat => SearchKind::Chat,
        Kind::Event => SearchKind::Event,
        Kind::Contact => SearchKind::Contact,
        Kind::Person => SearchKind::Person,
    }
}

fn count(value: usize) -> u32 {
    u32::try_from(value).unwrap_or(u32::MAX)
}

fn open(hit: &Hit) -> String {
    let title = utf8_percent_encode(&hit.title, NON_ALPHANUMERIC);
    match (&hit.target, hit.kind) {
        (Target::File { folder: true, .. }, _) => format!("/files/folders/{}", hit.id),
        (
            Target::File {
                parent: Some(parent),
                ..
            },
            _,
        ) => {
            format!("/files/folders/{parent}?select={}", hit.id)
        }
        (Target::File { .. }, _) => format!("/files/search?q={title}"),
        (Target::Issue { project_key, key }, _) => format!("/projects/{project_key}/issues/{key}"),
        (Target::Mail { mailbox, thread }, _) => format!("/mail/folders/{mailbox}?thread={thread}"),
        (Target::Chat { room }, _) => {
            format!("/chat/{}", utf8_percent_encode(room, NON_ALPHANUMERIC))
        }
        (_, Kind::Wiki) => format!("/wiki/pages/{}", hit.id),
        (_, Kind::Event) => "/calendar".to_owned(),
        (_, Kind::Contact) => "/contacts".to_owned(),
        _ => "/home".to_owned(),
    }
}

fn hit(found: &Hit) -> SearchHit {
    SearchHit {
        kind: kind(found.kind),
        id: found.id,
        title: found.title.clone(),
        path: found.path.clone(),
        snippet: found.snippet.as_ref().map(|snippet| SearchSnippet {
            text: snippet.text.clone(),
            marks: snippet
                .marks
                .iter()
                .map(|(from, to)| (count(*from), count(*to)))
                .collect(),
        }),
        author_id: found.author_id,
        author_name: found.author_name.clone(),
        modified_at: found.modified_at,
        score: found.score,
        open: open(found),
    }
}

fn group(found: &Group) -> SearchGroup {
    SearchGroup {
        kind: kind(found.kind),
        hits: found.hits.iter().map(hit).collect(),
        total: count(found.total),
        approximate: found.approximate,
    }
}

fn chip(found: &Chip) -> SearchChip {
    SearchChip {
        operator: found.operator.clone(),
        value: found.value.clone(),
    }
}

pub fn answer(found: &Answer, cursor: impl Fn(usize) -> String) -> SearchAnswer {
    SearchAnswer {
        files: Vec::new(),
        people: Vec::new(),
        events: Vec::new(),
        pages: Vec::new(),
        issues: Vec::new(),
        late: found.late.iter().map(|k| k.name().to_owned()).collect(),
        groups: found.groups.iter().map(group).collect(),
        facets: SearchFacets {
            kinds: found
                .facets
                .kinds
                .iter()
                .map(|entry| SearchKindCount {
                    kind: kind(entry.kind),
                    count: count(entry.count),
                })
                .collect(),
            people: found
                .facets
                .people
                .iter()
                .map(|entry| SearchPersonCount {
                    id: entry.id,
                    name: entry.name.clone(),
                    count: count(entry.count),
                })
                .collect(),
            dates: found
                .facets
                .dates
                .iter()
                .map(|entry| SearchDateCount {
                    label: entry.label.clone(),
                    count: count(entry.count),
                })
                .collect(),
        },
        parsed: found.parsed.iter().map(chip).collect(),
        semantic: found.semantic,
        reranked: found.reranked,
        took_ms: found.took_ms,
        next_cursor: found.next_offset.map(cursor),
    }
}
