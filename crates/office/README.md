# a.docs · Rust document module

The library creates a minimal DOCX package from plain text. It has no network or server dependencies. It does not import documents, render pages, edit collaborative state or include Euro-Office binaries.

From the workspace root, create a new file from UTF-8 input (up to 4 MiB in the CLI).

```sh
printf 'Project notes\n\nOwner\tAda\nStatus\tReady' | cargo run --locked -p acloud-office -- create notes.docx
cargo test --locked -p acloud-office
```

The output path must be new. A newline starts a paragraph, including a final empty paragraph for a trailing newline. Tabs become Word tab elements. The library function `acloud_office::create_docx(&str)` returns DOCX bytes. Callers must bound their input and account for XML expansion.

## Euro-Office interoperability

The optional test uses the [two-path x2t CLI](https://github.com/Euro-Office/core/blob/7280b5b8588bfee2faeb489f30bcfc5e2a065d72/X2tConverter/src/main.cpp#L93-L95) from an existing trusted Euro-Office installation. It passes a generated sample to the converter and checks for a marker in the resulting text. This tests readability, not layout fidelity.

```sh
ACLOUD_X2T=/absolute/path/to/x2t cargo test --locked -p acloud-office --test euro_office -- --ignored
```

No converter is started by the app. Keep the executable path under operator control. Before accepting uploaded documents, run converters outside the web server with process isolation, time and memory limits.

## Rich text prototype

`acloud-office import-json` reads DOCX on stdin and emits a ProseMirror document as JSON. `acloud-office export-json` takes the reverse path. The earlier `extract` and `encode` commands remain available for plain text.

The editable subset contains paragraphs, headings, alignment, hard breaks, tabs, bold, italic, underline, strikethrough, font family, size and direct RGB text colors. Export builds a new document and can add default heading styles. Keep the original file. Images, table structure, comments, tracked changes, headers, footers, inherited styles and precise page layout are outside this subset.

```sh
cargo test --locked -p acloud-office --test rich
```
