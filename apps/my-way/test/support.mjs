// Shared by the tests and scripts/check.mjs: runs the page's scripts in node:vm, and writes small
// MusicXML scores and ZIP archives. Every score here is made up for the tests.
import { DOMParser } from '@xmldom/xmldom';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { crc32, deflateRawSync } from 'node:zlib';

const appRoot = new URL('../', import.meta.url);

/** xmldom as strict as a browser: an error ends the parse, and nothing is logged. */
class StrictDOMParser extends DOMParser {
  constructor() {
    super({
      onError: (level, message) => {
        if (level !== 'warning') throw new Error(message);
      },
    });
  }
}

/** Runs the page scripts in a fresh context with the browser globals they use, then evaluates expression. */
export async function load(files, expression) {
  const ctx = vm.createContext({ TextDecoder, DOMParser: StrictDOMParser, DecompressionStream, Blob, Response });
  for (const file of files) vm.runInContext(await readFile(new URL(file, appRoot), 'utf8'), ctx, { filename: file });
  return vm.runInContext(expression, ctx);
}

/** Copies a value out of the vm realm, so deepEqual compares content and not prototypes. */
export const plain = (value) => JSON.parse(JSON.stringify(value));

export const bytes = (text) => new TextEncoder().encode(text).buffer;

/** @param {string[][]} parts each part's measures */
export const score = (parts, head = '') =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0">${head}<part-list>${parts
    .map((_, i) => `<score-part id="P${i + 1}"><part-name>Part ${i + 1}</part-name></score-part>`)
    .join('')}</part-list>${parts.map((measures, i) => `<part id="P${i + 1}">${measures.join('')}</part>`).join('')}</score-partwise>`;

export const measure = (number, ...body) => `<measure number="${number}">${body.join('')}</measure>`;

export const attributes = ({ divisions = 1, beats = 4, beatType = 4, staves = 0, extra = '' } = {}) =>
  `<attributes><divisions>${divisions}</divisions><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>${
    staves ? `<staves>${staves}</staves>` : ''
  }${extra}</attributes>`;

const STEP = /^([A-G])(#|b)?(-?\d)$/;

/** @param {string} pitch like C4, F#3 or Bb2 */
export function note(pitch, duration, { chord = false, grace = false, cue = false, tie = [], voice = 1, staff = 0 } = {}) {
  const [, step, alter, octave] = pitch.match(STEP);
  return `<note>${grace ? '<grace/>' : ''}${cue ? '<cue/>' : ''}${chord ? '<chord/>' : ''}<pitch><step>${step}</step>${
    alter ? `<alter>${alter === '#' ? 1 : -1}</alter>` : ''
  }<octave>${octave}</octave></pitch>${grace ? '' : `<duration>${duration}</duration>`}${[tie]
    .flat()
    .map((type) => `<tie type="${type}"/>`)
    .join('')}<voice>${voice}</voice>${staff ? `<staff>${staff}</staff>` : ''}</note>`;
}

export const rest = (duration, { voice = 1, staff = 0 } = {}) =>
  `<note><rest/><duration>${duration}</duration><voice>${voice}</voice>${staff ? `<staff>${staff}</staff>` : ''}</note>`;
export const backup = (duration) => `<backup><duration>${duration}</duration></backup>`;
export const forward = (duration) => `<forward><duration>${duration}</duration></forward>`;
export const direction = (types, sound = '') => `<direction>${types.map((t) => `<direction-type>${t}</direction-type>`).join('')}${sound}</direction>`;

export const repeatForward = '<barline location="left"><repeat direction="forward"/></barline>';
export const repeatBackward = (times) => `<barline location="right"><repeat direction="backward"${times ? ` times="${times}"` : ''}/></barline>`;
export const endingStart = (number) => `<barline location="left"><ending number="${number}" type="start"/></barline>`;
export const endingEnd = (number, type = 'stop', repeat = '') =>
  `<barline location="right"><ending number="${number}" type="${type}"/>${repeat}</barline>`;

/**
 * @param {string} root like C, Bb or F#
 * @param {{ text?: string, bass?: string, offset?: number, degrees?: [value: number, alter: number, type: string][] }} [options]
 */
export function harmony(root, kind, { text, bass, offset, degrees = [] } = {}) {
  const step = (name, tag) => `<${tag}-step>${name[0]}</${tag}-step>${name[1] ? `<${tag}-alter>${name[1] === '#' ? 1 : -1}</${tag}-alter>` : ''}`;
  return `<harmony><root>${step(root, 'root')}</root><kind${text === undefined ? '' : ` text="${text}"`}>${kind}</kind>${
    bass ? `<bass>${step(bass, 'bass')}</bass>` : ''
  }${degrees
    .map(([value, alter, type]) => `<degree><degree-value>${value}</degree-value><degree-alter>${alter}</degree-alter><degree-type>${type}</degree-type></degree>`)
    .join('')}${offset === undefined ? '' : `<offset>${offset}</offset>`}</harmony>`;
}

/**
 * A ZIP archive of the given files, each stored (method 0) or deflated (method 8).
 * @param {{ name: string, data: string | Buffer, method: 0 | 8 }[]} files
 */
export function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data, method } of files) {
    const raw = Buffer.from(data);
    const body = method === 8 ? deflateRawSync(raw) : raw;
    const path = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc32(raw), 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(path.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc32(raw), 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(path.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, path, body);
    centrals.push(central, path);
    offset += local.length + path.length + body.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

export const container = (path) =>
  `<?xml version="1.0" encoding="UTF-8"?><container><rootfiles><rootfile full-path="${path}" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>`;

/** A Node Buffer's own bytes as an ArrayBuffer, the type File.arrayBuffer() gives the page. */
export const arrayBuffer = (buffer) => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
