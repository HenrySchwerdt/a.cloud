# Fonts for PDF export

Liberation Sans Regular and Bold 2.1.5, from https://github.com/liberationfonts/liberation-fonts, taken from the Debian package fonts-liberation2. SIL Open Font License 1.1, see `OFL.txt` and the root `NOTICE`.

They are embedded in the binary with `include_bytes!` and only subsets of them end up in exported PDF files. They cover Latin, Greek and Cyrillic. Other scripts show the font's missing-glyph box.
