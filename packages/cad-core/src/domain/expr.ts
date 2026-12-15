/**
 * Safe numeric expressions for parameters / command macros.
 * Supports + - * / ( ), numbers, and identifiers (parameter names).
 */

export type ExprResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

type Tok =
  | { t: "num"; v: number }
  | { t: "id"; v: string }
  | { t: "op"; v: string }
  | { t: "(" }
  | { t: ")" };

function tokenize(src: string): Tok[] | { error: string } {
  const s = src.trim().replace(/\s+/g, "");
  if (!s) return { error: "Empty expression" };
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i]!;
    if ("+-*/()".includes(c)) {
      if (c === "(" || c === ")") out.push({ t: c });
      else out.push({ t: "op", v: c });
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(c)) {
      let j = i + 1;
      while (j < s.length && /[0-9.]/.test(s[j]!)) j += 1;
      const n = Number(s.slice(i, j));
      if (!Number.isFinite(n)) return { error: `Bad number near '${s.slice(i, j)}'` };
      out.push({ t: "num", v: n });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j]!)) j += 1;
      const id = s.slice(i, j);
      if (!IDENT.test(id)) return { error: `Bad name '${id}'` };
      out.push({ t: "id", v: id });
      i = j;
      continue;
    }
    return { error: `Unexpected '${c}'` };
  }
  return out;
}

/** Shunting-yard → RPN → evaluate. */
export function evaluateExpression(
  src: string,
  scope: Record<string, number>,
): ExprResult {
  const toks = tokenize(src);
  if ("error" in toks) return { ok: false, error: toks.error };

  const prec: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2 };
  const output: Tok[] = [];
  const ops: Tok[] = [];

  let expectUnary = true;
  for (const tok of toks) {
    if (tok.t === "num" || tok.t === "id") {
      output.push(tok);
      expectUnary = false;
      continue;
    }
    if (tok.t === "op") {
      // unary minus → 0 -
      if (expectUnary && (tok.v === "-" || tok.v === "+")) {
        output.push({ t: "num", v: 0 });
      }
      while (ops.length > 0) {
        const top = ops[ops.length - 1]!;
        if (top.t !== "op") break;
        if ((prec[top.v] ?? 0) < (prec[tok.v] ?? 0)) break;
        output.push(ops.pop()!);
      }
      ops.push(tok);
      expectUnary = true;
      continue;
    }
    if (tok.t === "(") {
      ops.push(tok);
      expectUnary = true;
      continue;
    }
    // )
    while (ops.length > 0 && ops[ops.length - 1]!.t !== "(") {
      output.push(ops.pop()!);
    }
    if (ops.length === 0 || ops[ops.length - 1]!.t !== "(") {
      return { ok: false, error: "Mismatched )" };
    }
    ops.pop();
    expectUnary = false;
  }
  while (ops.length > 0) {
    const top = ops.pop()!;
    if (top.t === "(") return { ok: false, error: "Mismatched (" };
    output.push(top);
  }

  const stack: number[] = [];
  for (const tok of output) {
    if (tok.t === "num") {
      stack.push(tok.v);
      continue;
    }
    if (tok.t === "id") {
      if (!(tok.v in scope) || !Number.isFinite(scope[tok.v]!)) {
        return { ok: false, error: `Unknown parameter '${tok.v}'` };
      }
      stack.push(scope[tok.v]!);
      continue;
    }
    if (tok.t === "op") {
      if (stack.length < 2) return { ok: false, error: "Incomplete expression" };
      const b = stack.pop()!;
      const a = stack.pop()!;
      let v = 0;
      if (tok.v === "+") v = a + b;
      else if (tok.v === "-") v = a - b;
      else if (tok.v === "*") v = a * b;
      else if (tok.v === "/") {
        if (Math.abs(b) < 1e-15) return { ok: false, error: "Division by zero" };
        v = a / b;
      }
      stack.push(v);
    }
  }
  if (stack.length !== 1 || !Number.isFinite(stack[0]!)) {
    return { ok: false, error: "Invalid expression" };
  }
  return { ok: true, value: stack[0]! };
}

/** Parse a pure number or expression against scope. */
export function parseMmInput(
  raw: string,
  scope: Record<string, number>,
): ExprResult {
  const t = raw.trim();
  if (!t) return { ok: false, error: "Empty" };
  if (/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t)) {
    const n = Number(t);
    return Number.isFinite(n)
      ? { ok: true, value: n }
      : { ok: false, error: "Bad number" };
  }
  return evaluateExpression(t, scope);
}
