// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Reads the colour roles of every built-in scheme from src/ui/styles/tokens.css, so the contrast check can compute with
// them. "standard" is the `:root` block in `@layer tokens`; each other scheme is a `:root[data-scheme="…"]` block
// over it, and a role it doesn't set comes from "standard" with the scheme's own --nh and --nk, as in CSS.
// Each role is light-dark(<light>, <dark>) or one colour for both modes. A colour is `white`, `black`, `var(--r-<role>)`
// or `oklch(L% C H [/ alpha])`, whose components may be `var(--nk)`, `var(--nh)` or a `calc()` product with them.
// The tokens derived from other roles (color-mix() and the fills' gradients) are skipped by name; any other value throws.

import type { Oklch } from "./colour-math";

export type Scheme = "standard" | "contrast" | "cvd";
export type Mode = "light" | "dark";
export interface Role {
  readonly light: Oklch;
  readonly dark: Oklch;
}
/** A scheme's colour roles, and whether tokens.css has a block of its own for it ("standard" is `:root`, so always). */
export interface SchemeColours {
  readonly ownBlock: boolean;
  readonly roles: ReadonlyMap<string, Role>;
}

const SCHEMES: readonly Scheme[] = ["standard", "contrast", "cvd"];
const DERIVED = new Set(["--r-mandatory-stripe", "--r-overdraft-hatch", "--r-preview"]);
const isDerived = (name: string): boolean => DERIVED.has(name) || name.startsWith("--r-fill-");
const NUMBER = String.raw`-?(?:\d+\.?\d*|\.\d+)`;

/** The text between the brace that opens at `open` and the brace that matches it. */
function blockBody(css: string, open: number): string {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error("tokens.css: unclosed block");
}

/** The declarations of the block whose selector matches, in order; undefined when there is none. */
function declarations(css: string, selector: RegExp): Map<string, string> | undefined {
  const match = selector.exec(css);
  if (!match) return undefined;
  const result = new Map<string, string>();
  for (const declaration of blockBody(css, match.index + match[0].length - 1).split(";")) {
    const colon = declaration.indexOf(":");
    if (colon < 0) continue;
    result.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim().replace(/\s+/g, " "));
  }
  return result;
}

/** The arguments of `name(…)` split at top-level commas, or undefined when `value` isn't that function. */
function functionArguments(value: string, name: string): string[] | undefined {
  if (!value.startsWith(`${name}(`) || !value.endsWith(")")) return undefined;
  const parts: string[] = [];
  let depth = 0;
  let start = name.length + 1;
  for (let i = start; i < value.length - 1; i++) {
    if (value[i] === "(") depth++;
    else if (value[i] === ")") depth--;
    else if (value[i] === "," && depth === 0) {
      parts.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (depth !== 0) return undefined;
  parts.push(value.slice(start, value.length - 1).trim());
  return parts;
}

/** `text` split at the spaces outside parentheses. */
function spaced(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if ((text[i] === " " || i === text.length) && depth === 0) {
      if (i > start) parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  return parts;
}

function readScheme(declared: ReadonlyMap<string, string>): Map<string, Role> {
  const variable = (name: "--nk" | "--nh"): number => {
    const value = declared.get(name);
    if (value === undefined || !new RegExp(`^${NUMBER}$`).test(value)) throw new Error(`tokens.css: ${name} is not a number: ${value}`);
    return Number(value);
  };
  const vars = { "--nk": variable("--nk"), "--nh": variable("--nh") };

  const component = (text: string): number | undefined => {
    if (new RegExp(`^${NUMBER}$`).test(text)) return Number(text);
    const single = /^var\((--nk|--nh)\)$/.exec(text);
    if (single) return vars[single[1] as "--nk" | "--nh"];
    const product =
      new RegExp(`^calc\\(var\\((--nk|--nh)\\) \\* (${NUMBER})\\)$`).exec(text) ??
      new RegExp(`^calc\\((${NUMBER}) \\* var\\((--nk|--nh)\\)\\)$`).exec(text);
    if (!product) return undefined;
    const [name, factor] = product[1]!.startsWith("--") ? [product[1]!, product[2]!] : [product[2]!, product[1]!];
    return vars[name as "--nk" | "--nh"] * Number(factor);
  };

  const roles = new Map<string, Role>();
  const resolving = new Set<string>();

  const colour = (text: string, mode: Mode, property: string): Oklch => {
    if (text === "white") return { l: 1, c: 0, h: 0 };
    if (text === "black") return { l: 0, c: 0, h: 0 };
    const reference = /^var\((--r-[a-z0-9-]+)\)$/.exec(text);
    if (reference) return role(reference[1]!)[mode];
    const parts = functionArguments(text, "oklch")?.length === 1 ? spaced(text.slice(6, -1)) : undefined;
    if (parts && (parts.length === 3 || (parts.length === 5 && parts[3] === "/")) && /%$/.test(parts[0]!)) {
      const l = component(parts[0]!.slice(0, -1));
      const c = component(parts[1]!);
      const h = component(parts[2]!);
      const alpha = parts.length === 5 ? component(parts[4]!) : undefined;
      if (l !== undefined && c !== undefined && h !== undefined && (parts.length === 3 || alpha !== undefined)) {
        return alpha === undefined ? { l: l / 100, c, h } : { l: l / 100, c, h, alpha };
      }
    }
    throw new Error(`tokens.css: ${property} has a colour the check can't read: ${text}`);
  };

  const role = (name: string): Role => {
    const known = roles.get(name);
    if (known) return known;
    const value = declared.get(name);
    if (value === undefined || isDerived(name)) throw new Error(`tokens.css: no colour role ${name}`);
    if (resolving.has(name)) throw new Error(`tokens.css: ${name} refers to itself`);
    resolving.add(name);
    const arms = functionArguments(value, "light-dark");
    let read: Role;
    if (arms === undefined) {
      read = { light: colour(value, "light", name), dark: colour(value, "dark", name) };
    } else if (arms.length === 2) {
      read = { light: colour(arms[0]!, "light", name), dark: colour(arms[1]!, "dark", name) };
    } else {
      throw new Error(`tokens.css: ${name} has a light-dark() without two values: ${value}`);
    }
    resolving.delete(name);
    roles.set(name, read);
    return read;
  };

  for (const name of declared.keys()) if (name.startsWith("--r-") && !isDerived(name)) role(name);
  return roles;
}

/** The colour roles of each built-in scheme, both modes, read from the text of tokens.css; a scheme without a block of
 * its own has Standard's roles and `ownBlock` false. */
export function readSchemes(css: string): ReadonlyMap<Scheme, SchemeColours> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const layer = /@layer tokens\s*\{/.exec(text);
  if (!layer) throw new Error("tokens.css: no @layer tokens");
  // A scheme block counts only inside the layer, beside Standard's: one outside it would beat every layer.
  const body = blockBody(text, layer.index + layer[0].length - 1);
  const standard = declarations(body, /:root\s*\{/);
  if (!standard) throw new Error("tokens.css: no :root block in @layer tokens");
  const result = new Map<Scheme, SchemeColours>();
  for (const scheme of SCHEMES) {
    const own = scheme === "standard" ? undefined : declarations(body, new RegExp(String.raw`:root\[data-scheme="${scheme}"\]\s*\{`));
    result.set(scheme, { ownBlock: scheme === "standard" || own !== undefined, roles: readScheme(new Map([...standard, ...(own ?? [])])) });
  }
  return result;
}
