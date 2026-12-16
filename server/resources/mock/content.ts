const PALETTES: ReadonlyArray<readonly [string, string, string]> = [
  ['#1a73e8', '#8ab4f8', '#e8f0fe'],
  ['#188038', '#81c995', '#e6f4ea'],
  ['#e37400', '#fdc069', '#fef7e0'],
  ['#c2185b', '#f48fb1', '#fce8f0'],
  ['#7b3ff2', '#c4a8ff', '#f3ebff'],
  ['#00796b', '#80cbc4', '#e0f2f1'],
]

export function photoSvg(seed: number, label: string): Buffer {
  const [a, b, c] = PALETTES[seed % PALETTES.length] ?? ['#1a73e8', '#8ab4f8', '#e8f0fe']
  const shift = (seed * 37) % 60
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="1200" height="800" fill="url(#sky)"/>
<circle cx="${850 + shift}" cy="${190 + shift}" r="90" fill="#fff" opacity="0.85"/>
<path d="M0 560 L${200 + shift} 330 L${420 + shift} 520 L${640} 270 L${900} 540 L1200 380 L1200 800 L0 800Z" fill="${a}" opacity="0.8"/>
<path d="M0 640 L260 470 L520 620 L800 450 L1200 640 L1200 800 L0 800Z" fill="${a}"/>
<text x="48" y="750" font-family="sans-serif" font-size="36" fill="#fff" opacity="0.9">${label}</text>
</svg>`
  return Buffer.from(svg)
}

export function textFile(title: string, lines = 24): Buffer {
  const body = Array.from({ length: lines }, (_, index) => `${index + 1}. ${title}: the quick brown fox jumps over the lazy dog.`).join('\n')
  return Buffer.from(`${title}\n${'='.repeat(title.length)}\n\n${body}\n`)
}

export function csvFile(): Buffer {
  const rows = ['Month,Revenue,Costs,Margin']
  for (let month = 1; month <= 12; month += 1) rows.push(`2026-${String(month).padStart(2, '0')},${40000 + month * 1900},${30000 + month * 900},${10000 + month * 1000}`)
  return Buffer.from(rows.join('\n'))
}

export function pdfFile(title: string): Buffer {
  const stream = `BT /F1 28 Tf 72 700 Td (${title}) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((object, index) => {
    offsets.push(out.length)
    out += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) out += `${String(offset).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(out)
}

export function wavTone(seconds = 3, hertz = 440): Buffer {
  const rate = 8000
  const samples = rate * seconds
  const buffer = Buffer.alloc(44 + samples * 2)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + samples * 2, 4)
  buffer.write('WAVEfmt ', 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(rate, 24)
  buffer.writeUInt32LE(rate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(samples * 2, 40)
  for (let index = 0; index < samples; index += 1) {
    const envelope = Math.min(1, index / 400, (samples - index) / 400)
    buffer.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hertz * index) / rate) * 9000 * envelope), 44 + index * 2)
  }
  return buffer
}

export function filler(size: number): Buffer {
  return Buffer.alloc(size, 0x41)
}
