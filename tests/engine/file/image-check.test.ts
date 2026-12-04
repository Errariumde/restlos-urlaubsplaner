// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decodeBase64, encodeBase64, imageProblem } from "../../../src/engine/file/image-check";
import type { TemplateImage } from "../../../src/engine/file/types";

const PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13);
const JPEG = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 16);

const image = (type: TemplateImage["type"]): TemplateImage => ({ name: "x", type, data: "" });
/** Node's `TextEncoder` and `btoa`, which the project's lib types lack. */
const node = globalThis as unknown as {
  TextEncoder: new () => { encode(text: string): Uint8Array };
  btoa(binary: string): string;
};
const utf8 = (text: string): Uint8Array => new node.TextEncoder().encode(text);
const svg = (text: string) => imageProblem(image("image/svg+xml"), utf8(text));
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
/** An SVG with `inner` inside its root element. */
const holding = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

describe("imageProblem", () => {
  it("passes a PNG's bytes as a PNG and a JPEG's as a JPEG", () => {
    expect(imageProblem(image("image/png"), PNG)).toBeUndefined();
    expect(imageProblem(image("image/jpeg"), JPEG)).toBeUndefined();
  });

  it.each([
    ["a JPEG's bytes as a PNG", "image/png", JPEG],
    ["a PNG's bytes as a JPEG", "image/jpeg", PNG],
    ["a PNG's bytes as an SVG", "image/svg+xml", PNG],
    ["a PNG cut short", "image/png", PNG.slice(0, 7)],
    ["no bytes as a PNG", "image/png", new Uint8Array()],
    ["no bytes as a JPEG", "image/jpeg", new Uint8Array()],
  ] as const)("gives type for %s", (_, type, bytes) => expect(imageProblem(image(type), bytes)).toBe("type"));

  it.each([
    ["a plain SVG", SVG],
    ["an SVG after an XML declaration and a comment", `<?xml version="1.0" encoding="UTF-8"?>\n<!-- made by hand -->\n${SVG}`],
    ["an SVG after whitespace and two comments", ` \t\r\n<!-- a --><!-- <svg --> ${SVG}`],
    ["an SVG with a local href", holding('<use href="#a"/>')],
    ["an SVG with a local xlink:href", holding("<use xlink:href='#a'/>")],
    ["an SVG with a local url()", holding('<rect style="fill:url(#g)"/><rect fill="url( \'#h\' )"/>')],
    ["an SVG with a text that isn't ASCII", holding("<text>Grüße 😀</text>")],
    ["an SVG with a character reference in its text", holding("<text>&#169; 2026</text>")],
    ["an SVG with a character reference in a comment", holding("<!-- <rect title='&#35;'> -->")],
    ["an SVG with a character reference after a style element", holding("<style>rect { fill: red }</style><text>&#169;</text>")],
    ["an SVG with a namespaced element that is allowed", holding('<svg:rect xmlns:svg="http://www.w3.org/2000/svg"/>')],
  ])("passes %s", (_, text) => expect(svg(text)).toBeUndefined());

  it.each([
    ["<!DOCTYPE svg>", `<!DOCTYPE svg>${SVG}`],
    ["<!DOCTYPE after the XML declaration", `<?xml version="1.0"?><!doctype svg [<!ENTITY a "b">]>${SVG}`],
    ["<!ENTITY", holding('<!ENTITY a "b">')],
    ['<image href="x.png"/>', holding('<image href="x.png"/>')],
    ["<IMAGE", holding('<IMAGE width="1"/>')],
    ["<script>", holding("<script>alert(1)</script>")],
    ["<foreignObject>", holding("<foreignObject><div/></foreignObject>")],
    ['href="http://a"', holding('<a href="http://a"><rect/></a>')],
    ["xlink:href='file:///x'", holding("<use xlink:href='file:///x'/>")],
    ["HREF = ' #a'", holding("<use HREF = ' #a'/>")],
    ['style="fill:url(http://a)"', holding('<rect style="fill:url(http://a)"/>')],
    ["url('file:///x')", holding("<rect style=\"fill:url('file:///x')\"/>")],
    ["URL(x)", holding('<rect fill="URL(x)"/>')],
    ["<x:image", holding('<x:image xmlns:x="http://www.w3.org/2000/svg" href="#a"/>')],
    ["<svg:script>", holding("<svg:script>alert(1)</svg:script>")],
    ["<svg:foreignObject>", holding("<svg:foreignObject><div/></svg:foreignObject>")],
    ["<a.b-c:IMAGE", holding('<a.b-c:IMAGE width="1"/>')],
    ["&# in an attribute", holding('<use href="&#104;ttp://a/b#c"/>')],
    ["&# in a style attribute", holding('<rect style="fill:u&#x72;l(http://a)"/>')],
    ["&# in an attribute after a quoted >", holding('<rect title=">" style="fill:u&#x72;l(http://a)"/>')],
    ["&# in an attribute's name", holding('<use h&#114;ef="http://a"/>')],
    ["&# in a style element", holding("<style>rect { fill: u&#114;l(http://a) }</style>")],
    ["&# in a style element after a child", holding("<svg:style>a<b/>u&#114;l(http://a)</svg:style>")],
    ["&# in a style element that doesn't end", holding("<style><style>u&#114;l(http://a)")],
    ["@import in a style element", holding('<style>@import "http://a/b.css";</style>')],
    ["@IMPORT in a style attribute", holding('<rect style="@IMPORT \'x.css\'; fill:red"/>')],
  ])("gives svg for %s", (_, text) => expect(svg(text)).toBe("svg"));

  it.each([
    ["an SVG with a NUL", holding("<text>a\u0000b</text>")],
    ["text whose first tag is <html", `<html>${SVG}</html>`],
    ["text without a tag", "svg"],
    ["<svgx", '<svgx xmlns="http://www.w3.org/2000/svg"/>'],
    ["an XML declaration that doesn't end", '<?xml version="1.0"'],
    ["a comment that doesn't end", `<!-- ${SVG}`],
    ["text before the root", `x${SVG}`],
    ["a byte order mark", `\uFEFF${SVG}`],
    ["an upper-case root", '<SVG xmlns="http://www.w3.org/2000/svg"/>'],
    ["a mixed-case root", '<Svg xmlns="http://www.w3.org/2000/svg"/>'],
  ])("gives type for %s", (_, text) => expect(svg(text)).toBe("type"));

  it.each([
    ["a lone continuation byte", [0x80]],
    ["a cut sequence", [0xc3]],
    ["an overlong slash", [0xc0, 0xaf]],
    ["a surrogate", [0xed, 0xa0, 0x80]],
    ["a code point over U+10FFFF", [0xf4, 0x90, 0x80, 0x80]],
  ])("gives type for an SVG that isn't UTF-8: %s", (_, extra) => {
    const bytes = utf8(holding("<text>x</text>"));
    const at = bytes.indexOf(0x78); // the "x"
    const broken = Uint8Array.from([...bytes.slice(0, at), ...extra, ...bytes.slice(at + 1)]);
    expect(imageProblem(image("image/svg+xml"), bytes)).toBeUndefined();
    expect(imageProblem(image("image/svg+xml"), broken)).toBe("type");
  });
});

describe("decodeBase64", () => {
  it.each([
    ["", []],
    ["QQ==", [0x41]],
    ["QUI=", [0x41, 0x42]],
    ["QUJD", [0x41, 0x42, 0x43]],
    ["iVBORw0KGgo=", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ["+/+/", [0xfb, 0xff, 0xbf]],
  ])("decodes %j", (data, bytes) => expect([...decodeBase64(data)]).toEqual(bytes));

  it("decodes what btoa encodes", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 64 }), (bytes) => {
        expect([...decodeBase64(node.btoa(String.fromCharCode(...bytes)))]).toEqual([...bytes]);
      }),
    );
  });

  it.each([["QQ="], ["Q!=="], ["QQ=A"], ["=QQQ"]])("throws for %j, which isn't Base64", (data) => expect(() => decodeBase64(data)).toThrow(RangeError));
});

describe("encodeBase64", () => {
  it("encodes as btoa does, and decodeBase64 gives the bytes back", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 64 }), (bytes) => {
        const data = encodeBase64(bytes);
        expect(data).toBe(node.btoa(String.fromCharCode(...bytes)));
        expect([...decodeBase64(data)]).toEqual([...bytes]);
      }),
    );
  });
});
