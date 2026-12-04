// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// An own template of the plan as the Typst writers take it (docs/dev/en/reference/typst-export.md, "Own templates"):
// a key that is safe in file names and in `plan.typ`'s import string, the images by their keys, and whether the
// writers can take a template at all.
import { decodeBase64 } from "../../../engine/file/image-check.ts";
import { imageKey } from "../../../engine/file/image-key.ts";
import { textFor } from "../../../engine/file/text.ts";
import type { TemplateImage } from "../../../engine/file/types.ts";
import { hash } from "../../../engine/hash.ts";
import { TYPST_API } from "../../../export/typst/header.ts";
import { TEMPLATE_ID, type TypstTemplate } from "../../../export/typst/single.ts";
import type { TemplateMeta } from "../../worker/protocol.ts";
import type { SheetKind } from "../sheet.ts";

/**
 * The key of the template `id` for Typst: the id itself when it matches `TEMPLATE_ID`, as the UUID of a loaded
 * template does; else `t-` and the id's 16 hexadecimal digits of `hash`, so an id with a quote or a space never
 * reaches a file name or the import string.
 */
export function typstTemplateKey(id: string): string {
  return TEMPLATE_ID.test(id) ? id : `t-${hash(id)}`;
}

/**
 * The template `meta` with its stored text and images, for the writers: its key, its name and its text, and each
 * image's decoded bytes by its key (`imageKey` of its name).
 */
export function ownTemplate(
  meta: TemplateMeta,
  stored: { typ: string; images: readonly TemplateImage[] },
): { template: TypstTemplate; images: Readonly<Record<string, Uint8Array>> } {
  return {
    template: { id: typstTemplateKey(meta.id), name: textFor(meta.name, "en"), text: stored.typ },
    images: Object.fromEntries(stored.images.map((image) => [imageKey(image.name), decodeBase64(image.data)])),
  };
}

/**
 * The "Vorlage" select's value of the built-in template: empty, since a template's id never is, so no template of a
 * plan file can take its place.
 */
export const BUILT_IN = "";

/** Why the writers can't take a template: a header that isn't theirs, or another data version than the app's. */
export type Unusable = "header" | "newer" | "older";

/** Why the template `meta` can't be downloaded or exported, or undefined when it can. */
export function templateUnusable(meta: Pick<TemplateMeta, "sheet" | "api">): Unusable | undefined {
  if (meta.sheet === undefined) return "header";
  if (meta.api > TYPST_API) return "newer";
  return meta.api < TYPST_API ? "older" : undefined;
}

/** The template `id` of `templates` when the writers can take it; else undefined. */
export function usableTemplate(templates: readonly TemplateMeta[], id: string): (TemplateMeta & { readonly sheet: SheetKind }) | undefined {
  const meta = templates.find((template) => template.id === id);
  return meta?.sheet === undefined || templateUnusable(meta) !== undefined ? undefined : (meta as TemplateMeta & { readonly sheet: SheetKind });
}
