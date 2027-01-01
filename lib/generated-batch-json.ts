/**
 * Recover ONLY complete, independently parseable array elements from a malformed
 * model response. Never repair or rewrite text, invent missing fields, guess
 * parent IDs, or shift positional references. Callers opt in with known batch
 * fields and must still apply their existing per-row validators.
 */
type BatchRecord = Record<string, unknown>;
const recoveredBatches = new WeakSet<object>();
export function isRecoveredGenerationBatch(value: unknown): boolean { return record(value) && recoveredBatches.has(value); }
const whitespace = (s: string, start: number) => { let i = start; while (i < s.length && /\s/.test(s[i])) i++; return i; };
const record = (x: unknown): x is BatchRecord => !!x && typeof x === "object" && !Array.isArray(x);
function stringEnd(s: string, start: number): number {
  for (let i=start+1;i<s.length;i++) {
    if (s[i] === "\\") { i++; continue; }
    if (s[i] === '"') return i+1;
  }
  return -1;
}
/** Scan a lexical value boundary without assuming its internal syntax is valid. */
function valueEnd(s: string, start: number): number {
  const first=s[start];
  if (first === '"') return stringEnd(s,start);
  if (first === "{" || first === "[") {
    const stack=[first === "{" ? "}" : "]"];
    for (let i=start+1;i<s.length;i++) {
      const c=s[i];
      if (c === '"') { const end=stringEnd(s,i); if(end<0)return -1; i=end-1; continue; }
      if (c === "{" || c === "[") stack.push(c === "{" ? "}" : "]");
      else if (c === "}" || c === "]") {
        if (stack.pop() !== c) return -1;
        if (!stack.length) return i+1;
      }
    }
    return -1;
  }
  if (!first || /[,:}\]]/.test(first)) return -1;
  let i=start;while(i<s.length && !/[\s,:{}\[\]"]/.test(s[i]))i++;
  // An unterminated primitive at EOF cannot be distinguished from truncation.
  return i>start && i<s.length ? i : -1;
}
function parseArray(s: string, start: number): { values: unknown[]; end: number; valid: number } {
  const values: unknown[]=[]; let i=start+1,valid=0,afterValue=false;
  while (i<s.length) {
    i=whitespace(s,i);
    if(s[i]==="]")return {values,end:i+1,valid};
    if(s[i]===","){if(!afterValue)values.push(null);afterValue=false;i++;continue;}
    const end=valueEnd(s,i);
    if(end<0) { if(i<s.length && s[i]!=="}")values.push(null); break; }
    // A quoted string followed by a colon is likely an escaped/missing array
    // terminator before a root key, not another array value. Stop, don't steal rows.
    if(s[i]==='"' && s[whitespace(s,end)]===":")break;
    try {const item:unknown=JSON.parse(s.slice(i,end));values.push(item);if(item!==null)valid++;}
    catch {values.push(null);}
    i=end;afterValue=true;
  }
  return {values,end:-1,valid};
}
export function parseGeneratedBatchObject(raw: string, arrayKeys: readonly string[], scalarKeys: readonly string[] = []): BatchRecord | null {
  // Only remove a leading reasoning wrapper; never normalize punctuation within authored strings.
  const source=raw.trim().replace(/^(?:\s*<(think|thinking|reasoning)>[\s\S]*?<\/\1>\s*)+/i,"").trim();
  const begin=source.indexOf("{");
  if(begin<0)return null;
  const end=valueEnd(source,begin);
  if(end>begin) {
    try {const parsed:unknown=JSON.parse(source.slice(begin,end)); if(record(parsed))return parsed;} catch {}
  }
  // Recover only declared top-level fields. Stop at lexical ambiguity; do not
  // search for arbitrary keys in malformed nested data or invented delimiters.
  const arr=new Set(arrayKeys), scalars=new Set(scalarKeys), seen=new Set<string>();
  const out:BatchRecord=Object.create(null);
  let i=begin+1,valid=0;
  while(i<source.length) {
    i=whitespace(source,i);
    if(source[i]===","){i++;continue;}
    if(source[i]!== '"')break;
    const keyEnd=stringEnd(source,i);
    if(keyEnd<0)break;
    let key:string;
    try{key=JSON.parse(source.slice(i,keyEnd));}catch{break;}
    if(seen.has(key))break;
    seen.add(key);
    i=whitespace(source,keyEnd);
    if(source[i]!==":")break;
    i=whitespace(source,i+1);
    if(source[i]==="[" && arr.has(key)){
      const batch=parseArray(source,i);
      out[key]=batch.values;
      valid+=batch.valid;
      if(batch.end<0)break;
      i=batch.end;continue;
    }
    const valueStop=valueEnd(source,i);
    if(valueStop<0)break;
    if(scalars.has(key)){
      try{const value:unknown=JSON.parse(source.slice(i,valueStop));if(typeof value==="string"||typeof value==="boolean"||typeof value==="number"||value===null)out[key]=value;}catch{}
    }
    i=valueStop;
  }
  if(!valid)return null;
  recoveredBatches.add(out);
  return out;
}
