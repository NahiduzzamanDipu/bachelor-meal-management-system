const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function toCsv({ headers, rows }) {
  const escape = (v) => {
    let s = String(v ?? "");
    if (typeof v === "string" && FORMULA_PREFIX.test(s)) {
      s = `'${s}`;
    }
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const lines = [];
  lines.push(headers.map(escape).join(","));
  for (const row of rows) {
    lines.push(row.map(escape).join(","));
  }
  return lines.join("\n") + "\n";
}

