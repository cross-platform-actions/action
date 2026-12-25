import {shQuote} from './quote'

export class ForwardedEnvironment {
  private readonly names: string[]

  constructor(names: string[]) {
    this.names = names
  }

  get printRcAssignments(): string {
    const names = `${shQuote(this.names.join(' '))}" \${env_var_names-}"`

    return `awk -v names=${names} '${awkProgram}'`
  }
}

const awkProgram = `BEGIN {
  q = sprintf("%c", 39)
  count = split(names, list, " ")
  for (i = 1; i <= count; i++) wanted[list[i]] = 1
  for (name in ENVIRON) {
    if (name !~ /^[A-Za-z_][A-Za-z0-9_]*$/) continue
    if (name != "CI" && name !~ /^GITHUB_/ && !(name in wanted)) continue
    value = ENVIRON[name]
    gsub(q, q q, value)
    print name "=" q value q
  }
}`
