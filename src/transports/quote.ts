// Quotes `value` as a single word for a POSIX shell.
export function shQuote(value: string): string {
  return `'${value.split("'").join("'\\''")}'`
}

// Quotes `value` as a single word for rc, the Plan 9 shell, which has no
// escape character: a quote inside a quoted word is written twice.
export function rcQuote(value: string): string {
  return `'${value.split("'").join("''")}'`
}
