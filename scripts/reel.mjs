#!/usr/bin/env node
// Makes an Instagram reel of a clue: a 1080×1920 video, its cover picture and
// a caption, in reels/<date>/. The answer stays hidden unless --reveal.
//
//   npm install --prefix lambda     (once; the drawing code lives there)
//   npm run reel -- 2027-01-01
//   npm run reel -- latest --reveal
//   npm run reel -- 2027-01-03 --file queue.json --countdown 5
//
// It needs ffmpeg. A clue comes from --file (one clue, or a list of them),
// else public/cryptics/, else the live site, which only has published clues.

import { execFile, spawn } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import {
  answerLetters,
  clueWords,
  enumeration,
  joinWords,
  spaceBefore,
  validateClue,
} from "../lambda/clue.mjs";
import {
  CANVAS,
  createRenderer,
  escape,
  INK,
  LABELS,
  QUIET,
  WHITE,
} from "../lambda/picture.mjs";
import { buttonColour, signColour, tilePath } from "../lambda/tiles.mjs";

const SITE = "https://cryptic.jeremyy.dev";
const ROOT = new URL("../", import.meta.url);

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;

// Instagram covers the top and bottom of a reel with its buttons and the
// caption, and the profile grid shows only the middle 1080×1440, so
// everything sits between about 280 and 1560.
const BAND = 380; // the floor tiles at the top
const TILE = 180;
// How fast the rows of tiles drift, in pixels a second, each row the other
// way from the one above.
const DRIFT = 15;
const SIGN = { width: 760, height: 200, border: 14, size: 112 };
const CLUE = { top: 670, maxWidth: 940, maxHeight: 470, lineHeight: 1.24 };
// Where Instagram's caption starts to cover the reel.
const SAFE_BOTTOM = 1560;
const CLUE_SIZES = { max: 104, min: 48 };
const SMALL = 0.6; // the enumeration, next to the clue
const ANSWER = { gap: 0.12, largest: 120, maxWidth: 940, lineGap: 40 };
const BLUE = LABELS.blue.fill;
const YELLOW = LABELS.yellow.fill;
const RED = LABELS.red.fill;

// --- The clue ----------------------------------------------------------------

const USAGE = `Usage: npm run reel -- <yyyy-MM-dd | latest> [--reveal] [--countdown <seconds>] [--file <clue.json>] [--music <track.mp3 | none>] [--out <folder>]`;

// The music, one track a reel, from music/ (README, "Music").
const MUSIC = new URL("music/", ROOT);
const FADE_IN = 0.5;
const FADE_OUT = 1.5;
const VOLUME = 0.8;

// The track for a clue: chosen by the date, so a clue's reel always has the
// same one, and the tracks take turns from day to day.
async function chooseTrack(date, choice) {
  if (choice === "none") return null;
  if (choice) {
    if (!existsSync(choice)) throw new Error(`No music at ${choice}.`);
    return choice;
  }
  const tracks = existsSync(MUSIC)
    ? (await readdir(MUSIC)).filter((name) => name.endsWith(".mp3")).sort()
    : [];
  if (tracks.length === 0) {
    console.warn("No tracks in music/, so the reel is silent.");
    return null;
  }
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  return fileURLToPath(new URL(tracks[day % tracks.length], MUSIC));
}

async function fetchText(url) {
  const response = await fetch(url);
  if (response.status === 404 || response.status === 403) return null;
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

async function loadClue(date, file) {
  if (file) {
    const data = JSON.parse(await readFile(file, "utf8"));
    const clues = Array.isArray(data) ? data : [data];
    const clue =
      date === "latest"
        ? clues.toSorted((a, b) => a.date.localeCompare(b.date)).at(-1)
        : clues.find((c) => c.date === date);
    if (!clue) throw new Error(`No clue for ${date} in ${file}.`);
    return clue;
  }
  const local = new URL(`public/cryptics/${date}.json`, ROOT);
  if (existsSync(local)) return JSON.parse(await readFile(local, "utf8"));
  const text = await fetchText(`${SITE}/cryptics/${date}.json`);
  if (!text) {
    throw new Error(
      `No published clue for ${date}. For a queued one, pass --file.`,
    );
  }
  return JSON.parse(text);
}

// "Friday, 1 January", as the player shows it.
const formatDate = (date) => {
  const d = new Date(`${date}T00:00:00Z`);
  const weekday = d.toLocaleDateString("en-GB", {
    weekday: "long",
    timeZone: "UTC",
  });
  const day = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return `${weekday}, ${day}`;
};

// A word's leading and trailing punctuation, which marks leave out, as the
// player's do (src/punctuation.ts). "&" and the like count as words.
const EDGES = /^((?:(?![#%&*@])\p{P})*)(.*?)((?:(?![#%&*@])\p{P})*)$/u;
const splitEdges = (word) => {
  const [, lead, core, trail] = EDGES.exec(word);
  return core ? [lead, core, trail] : ["", word, ""];
};

// --- Layout --------------------------------------------------------------------

// Lays out the clue's words in the fewest, most even lines that fit, at the
// largest size that fits. Each part of a hyphenated word is its own word, so
// that the definition can be marked, but the parts stay on one line.
function layOutClue(clue, measure, maxHeight = CLUE.maxHeight) {
  const words = clueWords(clue.clue);
  const length = `(${enumeration(clue.answer)})`;
  // Advance widths at size 100: a bar either side keeps the side bearings.
  const bars = measure("||", 100);
  const advance = (text) => measure(`|${text}|`, 100) - bars;
  const widths = words.map((word) => advance(escape(word)));
  const space = advance(" ");
  const lengthWidth = advance(length) * SMALL;

  // Groups of words with no space between them, which never break.
  const groups = [];
  for (const [i, word] of words.entries()) {
    if (i > 0 && spaceBefore(word) === "") groups.at(-1).push(i);
    else groups.push([i]);
  }
  const groupWidth = (group, g) =>
    group.reduce((sum, i) => sum + widths[i], 0) +
    (g === groups.length - 1 ? space + lengthWidth : 0);

  const fill = (limit) => {
    const lines = [];
    let width = Infinity;
    for (const [g, group] of groups.entries()) {
      const w = groupWidth(group, g);
      if (w > limit) return null;
      if (width + space + w > limit) {
        lines.push([]);
        width = w;
      } else {
        width += space + w;
      }
      lines.at(-1).push(...group);
    }
    return lines;
  };
  const linesAt = (size) => {
    const max = (CLUE.maxWidth * 100) / size;
    let best = fill(max);
    if (!best) return null;
    for (let limit = max - 10; limit > 0; limit -= 10) {
      const lines = fill(limit);
      if (!lines || lines.length > best.length) break;
      best = lines;
    }
    return best;
  };

  let size = CLUE_SIZES.max;
  const fits = (lines) =>
    lines && lines.length * size * CLUE.lineHeight <= maxHeight;
  while (size > CLUE_SIZES.min && !fits(linesAt(size))) size -= 2;
  const lines = linesAt(size) ?? [words.map((_, i) => i)];

  // Where each word goes, at this size.
  const scale = size / 100;
  const lineHeight = size * CLUE.lineHeight;
  const placed = lines.map((line, l) => {
    const last = l === lines.length - 1;
    let width = 0;
    const xs = line.map((i, n) => {
      if (n > 0 && spaceBefore(words[i]) === " ") width += space * scale;
      const x = width;
      width += widths[i] * scale;
      return x;
    });
    const total = width + (last ? (space + lengthWidth) * scale : 0);
    const left = (WIDTH - total) / 2;
    return {
      top: CLUE.top + l * lineHeight,
      words: line.map((i, n) => {
        const [lead, core, trail] = splitEdges(words[i]);
        const start = left + xs[n] + advance(escape(lead)) * scale;
        return {
          index: i,
          parts: [lead, core, trail],
          x: left + xs[n],
          // Where the word's letters are, without its punctuation.
          start,
          end: start + advance(escape(core)) * scale,
        };
      }),
      length: last ? { x: left + width + space * scale, text: length } : null,
    };
  });
  return {
    size,
    lineHeight,
    lines: placed,
    bottom: CLUE.top + lines.length * lineHeight,
  };
}

// The answer's tiles, a row for each word that fits, like the player's.
function layOutAnswer(answer, top, largest = ANSWER.largest) {
  const words = answer.match(/[A-Z]+-?/g) ?? [];
  const longest = Math.max(...words.map((w) => w.length));
  const unit = (letters) => letters * (1 + ANSWER.gap) - ANSWER.gap;
  // The size at which the longest word fits on a row.
  const size = Math.min(largest, ANSWER.maxWidth / unit(longest));
  const gap = size * ANSWER.gap;
  const wordGap = size / 2;

  const rows = [];
  let width = Infinity;
  for (const word of words) {
    const w = word.length * (size + gap) - gap;
    if (width + wordGap + w > ANSWER.maxWidth) {
      rows.push([]);
      width = w;
    } else {
      width += wordGap + w;
    }
    rows.at(-1).push(word);
  }

  const height = size * 1.2;
  const cells = [];
  let index = 0;
  rows.forEach((row, r) => {
    const rowWidth =
      row.reduce((sum, word) => sum + word.length * (size + gap) - gap, 0) +
      (row.length - 1) * wordGap;
    let x = (WIDTH - rowWidth) / 2;
    const y = top + r * (height + ANSWER.lineGap);
    for (const word of row) {
      for (const char of word) {
        if (char === "-") cells.push({ hyphen: true, x, y });
        else cells.push({ index: index++, x, y });
        x += size + gap;
      }
      x += wordGap - gap;
    }
  });
  return {
    size,
    height,
    cells,
    bottom: top + rows.length * height + (rows.length - 1) * ANSWER.lineGap,
  };
}

// --- Drawing -------------------------------------------------------------------

const rect = (x, y, width, height, radius, attributes = "") =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" ${attributes}/>`;

const text = (x, y, size, content, attributes = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" ${attributes}>${content}</text>`;

// The floor tiles, with each row shifted by shift pixels, alternately right
// and left.
function drawTiles(tile, shift) {
  const middle = WIDTH / 2;
  const svg = tile.replace(
    /width="\d+" height="\d+"/,
    `width="${TILE}" height="${TILE}"`,
  );
  const defs = [];
  const rows = [];
  for (let r = 0, top = BAND - TILE * 2.5; top < BAND; r++, top += TILE) {
    const x = middle - TILE / 2 + (r % 2 === 0 ? shift : -shift);
    defs.push(
      `<pattern id="row${r}" patternUnits="userSpaceOnUse" x="${x}" y="${top}" width="${TILE}" height="${TILE}">${svg}</pattern>`,
    );
    const y = Math.max(top, 0);
    rows.push(
      `<path fill="url(#row${r})" d="M0 ${y}h${WIDTH}v${Math.min(top + TILE, BAND) - y}H0z"/>`,
    );
  }
  return { defs: defs.join(""), body: rows.join("") };
}

// The rows of tiles, as [top, bottom] in the band.
const ROWS = [];
for (let top = BAND - TILE * 2.5; top < BAND; top += TILE) {
  ROWS.push([Math.max(top, 0), Math.min(top + TILE, BAND)]);
}

// Shifts that differ by less than this look the same, so the band is drawn
// once for each fraction of a pixel, and each frame is copied from those.
const PHASES = 8;

// The band, a tile wider on the left, with the tiles shifted right by
// phase, a fraction of a pixel.
const drawBand = (tile, phase) => {
  const width = WIDTH + TILE;
  const svg = tile.replace(
    /width="\d+" height="\d+"/,
    `width="${TILE}" height="${TILE}"`,
  );
  const x = TILE + WIDTH / 2 - TILE / 2 + phase;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${BAND}" viewBox="0 0 ${width} ${BAND}"><defs><pattern id="tiles" patternUnits="userSpaceOnUse" x="${x}" y="${BAND - TILE * 2.5}" width="${TILE}" height="${TILE}">${svg}</pattern></defs><path fill="url(#tiles)" d="M0 0h${width}v${BAND}H0z"/></svg>`;
};

// A frame of the moving band, as RGBA pixels in frame: each row is shift
// pixels along, alternately right and left.
function bandFrame(bands, shift, frame) {
  const stride = (WIDTH + TILE) * 4;
  ROWS.forEach(([top, bottom], r) => {
    const along = r % 2 === 0 ? shift : -shift;
    let whole = Math.floor(along);
    let phase = Math.round((along - whole) * PHASES);
    if (phase === PHASES) [whole, phase] = [whole + 1, 0];
    const from = (TILE - (((whole % TILE) + TILE) % TILE)) * 4;
    for (let y = top; y < bottom; y++) {
      bands[phase].copy(
        frame,
        y * WIDTH * 4,
        y * stride + from,
        y * stride + from + WIDTH * 4,
      );
    }
  });
  return frame;
}

// Everything in a scene. With scene.band false the tiles are left out, and
// their place is clear, for the moving band to show through.
function drawFrame(scene, { clue, tile, layout, answer }) {
  const date = clue.date;
  const sign = LABELS[signColour(date)];
  const button = LABELS[buttonColour(date)];
  const middle = WIDTH / 2;
  const parts = [];

  const tiles = scene.band === false ? null : drawTiles(tile, 0);
  const canvasTop = tiles ? 0 : BAND;
  parts.push(
    `<path fill="${CANVAS}" d="M0 ${canvasTop}h${WIDTH}v${HEIGHT - canvasTop}H0z"/>`,
  );
  if (tiles) parts.push(tiles.body);

  // The sign, over the tiles' edge.
  const signTop = BAND - SIGN.height / 2;
  const half = SIGN.border / 2;
  parts.push(
    rect(
      middle - SIGN.width / 2,
      signTop + 8,
      SIGN.width,
      SIGN.height,
      SIGN.height / 2,
      'opacity=".13"',
    ),
    rect(
      middle - SIGN.width / 2 + half,
      signTop + half,
      SIGN.width - SIGN.border,
      SIGN.height - SIGN.border,
      (SIGN.height - SIGN.border) / 2,
      `fill="${sign.fill}" stroke="${WHITE}" stroke-width="${SIGN.border}"`,
    ),
    text(
      middle,
      BAND + SIGN.size * 0.33,
      SIGN.size,
      "Cryptic SG",
      `fill="${sign.text}" text-anchor="middle"`,
    ),
    text(
      middle,
      580,
      48,
      escape(formatDate(date)),
      `fill="${QUIET}" text-anchor="middle"`,
    ),
  );

  // The clue. Once revealed, the definition is marked as the player marks it.
  const { size, lineHeight } = layout;
  // Which definition a word is in, or -1.
  const definitionAt = (word) =>
    clue.definitions.findIndex((marks) => marks.includes(word));
  const indicators = new Set(clue.indicators);
  for (const line of layout.lines) {
    const baseline = line.top + lineHeight / 2 + size * 0.34;
    // A mark for each definition, or each part of one on a line.
    const runs = [];
    for (const [n, word] of line.words.entries()) {
      const at = definitionAt(word.index);
      if (!scene.marks || at < 0) continue;
      const previous = line.words[n - 1];
      if (previous && definitionAt(previous.index) === at) {
        runs.at(-1).end = word.end;
      } else {
        runs.push({ start: word.start, end: word.end });
      }
    }
    for (const { start, end } of runs) {
      parts.push(
        rect(
          start - 4,
          line.top + lineHeight * 0.52,
          end - start + 8,
          lineHeight * 0.36,
          4,
          `fill="${YELLOW}"`,
        ),
      );
    }
    for (const word of line.words) {
      const [lead, core, trail] = word.parts.map(escape);
      const marked = scene.marks && indicators.has(word.index);
      const content = marked
        ? `${lead}<tspan fill="${BLUE}">${core}</tspan>${trail}`
        : lead + core + trail;
      parts.push(text(word.x, baseline, size, content, `fill="${INK}"`));
    }
    if (line.length) {
      parts.push(
        text(
          line.length.x,
          baseline,
          size * SMALL,
          line.length.text,
          `fill="${QUIET}"`,
        ),
      );
    }
  }

  // The answer's tiles, filled in as far as scene.letters.
  const letters = answerLetters(clue.answer);
  const s = answer.size;
  for (const cell of answer.cells) {
    if (cell.hyphen) {
      parts.push(
        text(
          cell.x + s / 2,
          cell.y + answer.height * 0.62,
          s * 0.6,
          "-",
          `fill="${INK}" text-anchor="middle"`,
        ),
      );
      continue;
    }
    const filled = cell.index < (scene.letters ?? 0);
    parts.push(
      rect(
        cell.x,
        cell.y + s * 0.07 + 6,
        s,
        answer.height,
        s / 5,
        'opacity=".12"',
      ),
      rect(
        cell.x,
        cell.y + s * 0.07,
        s,
        answer.height,
        s / 5,
        `fill="${BLUE}"`,
      ),
      rect(
        cell.x,
        cell.y,
        s,
        answer.height,
        s / 5,
        `fill="${filled && scene.solved ? YELLOW : WHITE}"`,
      ),
    );
    if (filled) {
      parts.push(
        text(
          cell.x + s / 2,
          cell.y + answer.height / 2 + s * 0.21,
          s * 0.6,
          letters[cell.index],
          `fill="${INK}" text-anchor="middle"`,
        ),
      );
    }
  }

  // What's under the tiles, one below the other.
  let y = answer.bottom + 110;
  const line = (content, size, gap = size * 1.3) => {
    parts.push(
      text(middle, y, size, content, `fill="${INK}" text-anchor="middle"`),
    );
    y += gap;
  };
  if (scene.countdown != null || scene.cover) line("Can you crack it?", 56, 90);
  if (scene.countdown != null) {
    const r = 92;
    const cy = y + r;
    y = cy + r;
    parts.push(
      `<circle cx="${middle}" cy="${cy + 8}" r="${r}" opacity=".13"/>`,
      `<circle cx="${middle}" cy="${cy}" r="${r - half}" fill="${button.fill}" stroke="${WHITE}" stroke-width="${SIGN.border}"/>`,
      text(
        middle,
        cy + 38,
        110,
        String(scene.countdown),
        `fill="${button.text}" text-anchor="middle"`,
      ),
    );
  }
  if (scene.explanation) {
    for (const part of wrap(clue.explanation, 46, 920, scene.measure)) {
      line(escape(part), 46, 62);
    }
    y += 30;
  }
  if (scene.invite) {
    // Links in a reel can't be tapped, so it points to the profile's.
    const link = `<tspan fill="${RED}">link in bio</tspan>`;
    if (scene.explanation) {
      line(`New clue daily: ${link}`, 56, 20);
    } else {
      line("Solve it, with hints, at the", 56, 76);
      line(link, 64, 20);
    }
  }

  const defs = `<defs>${tiles?.defs ?? ""}</defs>`;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${defs}<g font-family="Caprasimo">${parts.join("")}</g></svg>`,
    // How far down the picture goes.
    bottom: y,
  };
}

// Splits text into lines no wider than max at a size.
function wrap(content, size, max, measure) {
  const lines = [];
  for (const word of content.split(/\s+/)) {
    const next = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && measure(escape(next), size) <= max)
      lines[lines.length - 1] = next;
    else lines.push(word);
  }
  return lines;
}

// --- The reel ------------------------------------------------------------------

// Each scene is one picture, shown for some seconds.
function scenes(clue, { reveal, countdown }) {
  const list = [];
  for (let n = countdown; n >= 1; n--) list.push({ countdown: n, seconds: 1 });
  if (reveal) {
    const count = answerLetters(clue.answer).length;
    for (let n = 1; n <= count; n++) list.push({ letters: n, seconds: 0.12 });
    list.push({
      letters: count,
      solved: true,
      marks: true,
      explanation: true,
      invite: true,
      seconds: 5,
    });
  } else {
    list.push({ invite: true, seconds: 4 });
  }
  return list;
}

function caption(clue, reveal) {
  const text = `${joinWords(clueWords(clue.clue))} (${enumeration(clue.answer)})`;
  return [
    `Cryptic SG, ${formatDate(clue.date)}`,
    "",
    text,
    "",
    reveal
      ? "The answer is at the end, so pause now if you want to solve it first."
      : "Think you've got it? Check your answer, with hints if you're stuck, at the link in bio.",
    "A new cryptic clue with a local twist every day at 8am.",
    "",
    "#crypticclue #cryptic #crypticcrossword #wordplay #puzzle #singapore #singlish #sgpuzzle",
    "",
  ].join("\n");
}

const run = promisify(execFile);

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      reveal: { type: "boolean", default: false },
      countdown: { type: "string", default: "10" },
      file: { type: "string" },
      out: { type: "string" },
      music: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [date] = positionals;
  const countdown = Number(values.countdown);
  if (
    values.help ||
    !date ||
    !/^(\d{4}-\d{2}-\d{2}|latest)$/.test(date) ||
    !(countdown >= 0 && countdown <= 30)
  ) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 1);
  }

  try {
    await run("ffmpeg", ["-version"]);
  } catch {
    throw new Error("The reel needs ffmpeg (brew install ffmpeg).");
  }

  const clue = await loadClue(date, values.file);
  const problems = validateClue(clue, clue.date);
  if (problems.length > 0) throw new Error(problems.join("\n"));

  const { measure, pixels, png } = await createRenderer();
  const tile = await readFile(
    new URL(`public/${tilePath(clue.date)}`, ROOT),
    "utf8",
  );
  const list = scenes(clue, { reveal: values.reveal, countdown });
  const track = await chooseTrack(clue.date, values.music);

  // A long clue, and its tiles, are set smaller until every scene is clear
  // of the caption.
  let drawing;
  for (let step = 0; ; step++) {
    const maxHeight = CLUE.maxHeight - step * 20;
    const layout = layOutClue(clue, measure, maxHeight);
    const largest = Math.max(84, ANSWER.largest - step * 4);
    const answer = layOutAnswer(clue.answer, layout.bottom + 80, largest);
    drawing = { clue, tile, layout, answer };
    // Both kinds of reel, so that a clue's two reels match.
    const bottom = Math.max(
      ...[true, false]
        .flatMap((reveal) => scenes(clue, { reveal, countdown }))
        .map((scene) => drawFrame({ ...scene, measure }, drawing).bottom),
    );
    if (bottom <= SAFE_BOTTOM) break;
    if (maxHeight <= 200 || layout.size <= CLUE_SIZES.min) {
      console.warn(
        "The clue is too long to keep clear of Instagram's caption.",
      );
      break;
    }
  }
  const draw = (scene) => png(drawFrame({ ...scene, measure }, drawing).svg);

  const out = values.out ?? fileURLToPath(new URL(`reels/${clue.date}/`, ROOT));
  await mkdir(out, { recursive: true });
  const frames = await mkdtemp(join(tmpdir(), "cryptic-reel-"));
  try {
    // The scenes, with a clear space where the tiles go.
    const entries = [];
    for (const [i, scene] of list.entries()) {
      const name = join(frames, `scene-${String(i).padStart(3, "0")}.png`);
      await writeFile(name, draw({ ...scene, band: false }));
      entries.push(`file '${name}'`, `duration ${scene.seconds}`);
    }
    const seconds = list.reduce((sum, scene) => sum + scene.seconds, 0);

    // The tiles, a frame at a time. Over a reel of some length they move
    // exactly a whole tile, so that the reel loops without a jump.
    const loops = Math.round((seconds * DRIFT) / TILE);
    const speed = loops > 0 ? (loops * TILE) / seconds : DRIFT;
    const count = Math.round(seconds * FPS);
    const bands = Array.from(
      { length: PHASES },
      (_, k) => pixels(drawBand(tile, k / PHASES)).pixels,
    );
    // The concat demuxer skips the last one's duration unless it's repeated.
    entries.push(entries.at(-2));
    const listFile = join(frames, "frames.txt");
    await writeFile(listFile, entries.join("\n") + "\n");

    const video = join(out, "reel.mp4");
    const ffmpeg = spawn(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        `${WIDTH}x${BAND}`,
        "-framerate",
        String(FPS),
        "-i",
        "pipe:0",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        listFile,
        // The music, or silence, since some apps refuse a video with no
        // sound at all.
        ...(track
          ? ["-i", track]
          : [
              "-f",
              "lavfi",
              "-i",
              "anullsrc=channel_layout=stereo:sample_rate=48000",
            ]),
        "-filter_complex",
        `[0:v]pad=${WIDTH}:${HEIGHT}:0:0:color=0x${CANVAS.slice(1)}[bg];` +
          `[1:v]fps=${FPS}[fg];` +
          `[bg][fg]overlay=0:0:shortest=1,format=yuv420p[v];` +
          `[2:a]atrim=0:${seconds},asetpts=N/SR/TB,volume=${VOLUME},` +
          `afade=t=in:d=${FADE_IN},afade=t=out:st=${seconds - FADE_OUT}:d=${FADE_OUT},` +
          `aresample=48000[a]`,
        "-map",
        "[v]",
        "-map",
        "[a]",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-profile:v",
        "high",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-shortest",
        "-movflags",
        "+faststart",
        video,
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = new Promise((resolve, reject) => {
      ffmpeg.on("error", reject);
      ffmpeg.on("close", (code) =>
        code === 0 ? resolve() : reject(new Error(`ffmpeg failed (${code}).`)),
      );
    });
    // The band's frames go straight to ffmpeg, as they're made.
    const frame = Buffer.alloc(WIDTH * BAND * 4);
    for (let f = 0; f < count; f++) {
      const chunk = Buffer.from(bandFrame(bands, (speed * f) / FPS, frame));
      if (!ffmpeg.stdin.write(chunk)) {
        await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
      }
    }
    ffmpeg.stdin.end();
    await done;
    await writeFile(join(out, "cover.png"), draw({ cover: true }));
    await writeFile(join(out, "caption.txt"), caption(clue, values.reveal));
    console.log(
      `${video} (${seconds.toFixed(1)}s, answer ${values.reveal ? "shown" : "hidden"}, ${track ? basename(track) : "no music"}), cover.png and caption.txt`,
    );
  } finally {
    await rm(frames, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
