import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { readXml } from './xml.js';

describe('an element-only document read into the value every path reads', () => {
  test('the document element is the one top key, a name met twice a list in order, a leaf its text, an empty element the empty string', () => {
    expect(readXml(`<?xml version="1.0" encoding="UTF-8"?>
<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <Name>kit</Name><Prefix/><Marker></Marker>
  <Contents><Key>a</Key><Size>434234</Size></Contents>
  <Contents><Key>b</Key></Contents>
  <Contents><Key>c</Key></Contents>
  <IsTruncated>false</IsTruncated>
</ListBucketResult>`)).toEqual({ ListBucketResult: { Name: 'kit', Prefix: '', Marker: '',
      Contents: [{ Key: 'a', Size: '434234' }, { Key: 'b' }, { Key: 'c' }], IsTruncated: 'false' } });
  });

  test('a leaf whose text is spaces keeps them, and text is decoded for the five entities and character references alone', () => {
    expect(readXml(`<a><Key>   </Key><T>&lt;&amp;&gt;&quot;&apos;&#65;&#x42;&#x1F600; é</T></a>`)).toEqual({ a: { Key: '   ', T: `<&>"'AB😀 é` } });
  });

  test("attributes are skipped, a default xmlns among them, and an attribute's quotes may be single", () => {
    expect(readXml(`<?xml version='1.0'?><Error xmlns="urn:x" kind='a &amp; b'><Code id="1">SlowDown</Code ></Error>`)).toEqual({ Error: { Code: 'SlowDown' } });
  });

  test("a byte order mark is no part of a document: the answer's decoding skips one before the reader", () => {
    expect([readXml('\uFEFF<a>x</a>'), readXml('\uFEFF<?xml version="1.0"?><a/>'), readXml('<a>\uFEFF</a>')]).toEqual([undefined, undefined, { a: '\uFEFF' }]);
  });

  test('a document 32 elements deep is read', () => {
    expect(readXml(`${'<a>'.repeat(31)}<b>x</b>${'</a>'.repeat(31)}`)).toBeTypeOf('object');
  });
});

describe('hostile: each answer that is not plain element-only XML is refused', () => {
  test.each([
    ['a billion-laughs DOCTYPE', '<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;">]><lolz>&lol2;</lolz>'],
    ['an external entity', '<!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><a>&x;</a>'],
    ['an entity declaration alone', '<!ENTITY x "y"><a/>'],
    ['an undefined entity', '<a>&x;</a>'],
    ['an inherited name as an entity', '<a>&constructor;</a>'],
    ['an undefined entity in an attribute', '<a b="&x;"/>'],
    ['an ampersand alone', '<a>a & b</a>'],
    ['a character reference to no XML character', '<a>&#0;</a>'],
    ['a character reference to a surrogate', '<a>&#xD800;</a>'],
    ['a raw NUL in text, as its reference is', '<a>a\u0000b</a>'],
    ['a raw control character in text', '<a>\u0001</a>'],
    ['a raw U+FFFE in text', '<a>\uFFFE</a>'],
    ['a raw lone surrogate in text', '<a>\uD800</a>'],
    ['a raw control character in an attribute', '<a b="\u0007"/>'],
    ['a raw control character between elements', '<a>\u0001<b/></a>'],
    ['a character reference past Unicode', '<a>&#x110000;</a>'],
    ['a comment', '<a><!-- c --></a>'],
    ['CDATA', '<a><![CDATA[x]]></a>'],
    ['a processing instruction', '<a><?pi x?></a>'],
    ['a declaration that is not first', ' <?xml version="1.0"?><a/>'],
    ['a declaration of another encoding', '<?xml version="1.0" encoding="ISO-8859-1"?><a/>'],
    ['text beside child elements', '<a>text<b/></a>'],
    ['text after child elements', '<a><b/>text</a>'],
    ['two roots', '<a/><b/>'],
    ['text outside the document element', '<a/>x'],
    ['a prefixed element name', '<s3:a/>'],
    ['a prefixed attribute name', '<a s3:b="x"/>'],
    ['an xmlns: declaration', '<a xmlns:x="urn:x"/>'],
    ['a name outside the grammar', '<1a/>'],
    ['a name with a character outside the grammar', '<aé/>'],
    ['__proto__', '<a><__proto__>x</__proto__></a>'],
    ['constructor', '<constructor/>'],
    ['prototype', '<a><prototype/></a>'],
    ['an attribute holding <', '<a b="<"/>'],
    ['an attribute with no space before it', '<a b="1"c="2"/>'],
    ['a closing tag with attributes', '<a></a b="1">'],
    ['a closing tag that is also empty', '<a></a/>'],
    ['a closing tag of another name', '<a></b>'],
    ['an element never closed', '<a><b></b>'],
    ['a tag never ended', '<a b="1"'],
    ['no document element', '  '],
    ['an empty body', ''],
    ['depth 33', `${'<a>'.repeat(32)}<b>x</b>${'</a>'.repeat(32)}`],
  ])('%s', (_, document) => { expect(readXml(document)).toBeUndefined(); });

  test('a body past 10 MiB is refused, one of 10 MiB read', () => {
    const at = (bytes: number) => `<a>${'x'.repeat(bytes - '<a></a>'.length)}</a>`;
    expect([readXml(at(10 * 1024 * 1024)) !== undefined, readXml(at(10 * 1024 * 1024 + 1))]).toEqual([true, undefined]);
  });

  test('a long run of attributes or whitespace in a tag is read in one pass', () => {
    const started = performance.now();
    expect(readXml(`<a${' '.repeat(5_000_000)}`)).toBeUndefined();
    expect(readXml(`<a${' b="1"'.repeat(500_000)}/>`)).toEqual({ a: '' });
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('references decoded in bounded memory, to the same text as before', () => {
  // The decoding the reader had before it wrote code units into one buffer: one regex match, and its strings, per reference.
  const ENTITIES = new Map([['lt', '<'], ['gt', '>'], ['amp', '&'], ['quot', '"'], ['apos', "'"]]);
  const allowed = (point: number) => point === 0x9 || point === 0xa || point === 0xd || (point >= 0x20 && point <= 0xd7ff)
    || (point >= 0xe000 && point <= 0xfffd) || (point >= 0x10000 && point <= 0x10ffff);
  const before = (text: string) => {
    try {
      return text.replace(/&(?:([a-z]+)|#(\d{1,7})|#x([0-9a-fA-F]{1,6}));|&/gu, (_, name?: string, digits?: string, hex?: string) => {
        const point = digits === undefined ? hex === undefined ? undefined : Number.parseInt(hex, 16) : Number(digits);
        const value = name === undefined ? point !== undefined && allowed(point) ? String.fromCodePoint(point) : undefined : ENTITIES.get(name);
        if (value === undefined) throw new Error('refused');
        return value;
      });
    } catch { return undefined; }
  };
  const pieces = ['x', ' ', 'é', '😀', '﻿', '&', '&amp', '&amp;', '&lt;', '&gt;', '&quot;', '&apos;', '&AMP;', '&ampx;', '&am;', '&amp;amp;',
    '&#;', '&#x;', '&#xZZ;', '&#X41;', '&#0;', '&#9;', '&#65;', '&#0000065;', '&#00000065;', '&#x41;', '&#x0041;', '&#x00041;', '&#x000041;',
    '&#xD800;', '&#xDFFF;', '&#xFFFE;', '&#xFFFD;', '&#xFEFF;', '&#x10FFFF;', '&#1114111;', '&#1114112;', '&#x110000;', '&#x1F600;',
    '&#128512;', '&#65', '&#x41', '&unknown;', '&constructor;', '&#38;amp;', '&#38;', '&;', '& amp;', '&#-1;', '&#+1;', '&#１;'];
  // Every piece alone, every pair, and a seeded run of longer mixes.
  const corpus = [...pieces, ...pieces.flatMap(a => pieces.map(b => a + b))];
  let seed = 7;
  const next = () => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return seed; };
  for (let i = 0; i < 2000; i++) corpus.push(Array.from({ length: 1 + next() % 12 }, () => pieces[next() % pieces.length]).join(''));

  test('a leaf and an attribute read every text of the corpus as the earlier decoding did, refusals included', () => {
    const read = corpus.map(text => [readXml(`<a>${text}</a>`), readXml(`<a b="${text}"/>`)]);
    const expected = corpus.map(text => {
      const value = before(text);
      return value === undefined ? [undefined, undefined] : [{ a: value }, { a: '' }];
    });
    expect(read).toEqual(expected);
  });

  test.each([['&amp;', '&'], ['&#65;', 'A'], ['&#x1F600;', '😀']])('10 MiB of %s is read whole under a 64 MiB heap', (reference, character) => {
    // Run alone under a capped heap: decoding one string per reference took about forty times the body and aborted there.
    const count = Math.floor((10 * 1024 * 1024 - '<r></r>'.length) / reference.length);
    const script = `const { readXml } = await import(process.argv[1]);
      const value = readXml('<r>' + ${JSON.stringify(reference)}.repeat(${String(count)}) + '</r>');
      process.stdout.write(String(value?.r === ${JSON.stringify(character)}.repeat(${String(count)})));`;
    const run = spawnSync(process.execPath, ['--max-old-space-size=64', '--input-type=module', '-e', script,
      fileURLToPath(new URL('xml.ts', import.meta.url))], { encoding: 'utf8' });
    expect({ status: run.status, out: run.stdout }).toEqual({ status: 0, out: 'true' });
  }, 30_000);
});
