import type { Course } from "./core/course";
import { HOLES, type Hole } from "./core/holes";
import { PHYSICS_DT } from "./core/physics";
import type { Vec } from "./core/vec";
import { clientToView, fitView } from "./core/viewport";
import { Editor, bigEnough, cornerHandle, editFromQuery, sameItem, shapeFor } from "./editor/editor";
import { MAX_FILE_CHARS, draftKey, holeFileName, parseHole, serializeHole } from "./editor/holeFile";
import { attachPointer } from "./game/input";
import { startLoop } from "./game/loop";
import { Play, RESTART_DELAY, SCORECARD_DELAY } from "./game/play";
import { type Mode, exposePuttApi } from "./game/puttApi";
import { Round, holeFromQuery } from "./game/round";
import { debugFromQuery } from "./game/trace";
import { drawDebug } from "./render/debug";
import { drawAim, drawPowerMeter } from "./render/aim";
import { drawBall } from "./render/ball";
import { CourseArt } from "./render/course";
import { drawFlag } from "./render/cup";
import {
  CANT_TEST,
  type FileAction,
  TOAST_TIME,
  type ToastKind,
  drawCorner,
  drawEditorHud,
  drawFileButtons,
  drawToast,
  fileButtonAt,
  drawGrid,
  drawHandle,
  drawItemOutline,
  drawOutlineWarning,
  drawParControl,
  drawProblems,
  drawShapePreview,
  drawSlopeBadge,
  drawTeeMarker,
  drawTestAgain,
  drawTestHud,
  drawToolbar,
  handleState,
  parButtonAt,
  toolAt,
} from "./render/editor";
import { drawHoleLabel, drawHoledBanner, drawStrokes, drawTitle, holedMessage, moveOnPrompt } from "./render/hud";
import { drawFinalScreen, finalLayout, inBox } from "./render/final";
import { drawScorecard } from "./render/scorecard";
import { drawSlopeArrows } from "./render/slope";
import { drawOccluders } from "./render/walls";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

const round = new Round(HOLES, holeFromQuery(window.location.search, HOLES.length));
/** Static art for the hole on screen; rebuilt whenever that hole object changes. */
let art = new CourseArt(round.hole);
let viewScale = 1;
/** Physics overlay: on with ?debug=1, toggled with D. */
let debug = debugFromQuery(window.location.search);

/** Playing the round, editing the current hole (?edit=1, or E), or test-playing the edit (P in the editor). */
let mode: Mode = "play";
/** One editor per hole, kept while the page is open, so going back to play and returning keeps your edits. */
const editors = new Map<number, Editor>();
let editor: Editor | null = null;
/** The edited hole being test-played; never touches the round or its scores. */
let testPlay: Play | null = null;
/** A short message under the editor's top bar: what it says, how it looks, when it went up (s). */
let toast: { text: string; kind: ToastKind; at: number } | null = null;
/** When Reset was first clicked (s); a second click within RESET_CONFIRM seconds throws the edits away. */
let resetArmedAt = -Infinity;
const RESET_CONFIRM = 3;
/** The hole object last written to each hole's localStorage draft, so a draft is only written when it changes. */
const savedDrafts = new Map<number, Hole>();

const now = (): number => performance.now() / 1000;
const showToast = (text: string, kind: ToastKind): void => {
  toast = { text, kind, at: now() };
};

/** Tab is held down: show the scorecard over the hole. */
let tabHeld = false;
/** Seconds the scorecard has been on screen (0 when hidden), for its pop-in. */
let cardFor = 0;
/** The card is up after each hole (once the banner has had its moment) and whenever Tab is held. */
const cardShown = (): boolean => mode === "play" && (tabHeld || round.cardDue);
/** After the last hole the final screen replaces the card: total, Play again, copyright. */
const finalShown = (): boolean => mode === "play" && round.finished && round.cardDue;
/** Last pointer position in game pixels, for button hovers. */
let pointer: Vec = { x: -1, y: -1 };
const overPlayAgain = (): boolean => finalShown() && inBox(pointer, finalLayout().button);
/** The hole drawn on screen: the editor's copy while editing or test-playing, otherwise the hole being played. */
const shownHole = (): Hole => (mode !== "play" && editor ? editor.hole : round.hole);
/** The ball on screen: the test play's, or the round's. */
const activePlay = (): Play => (mode === "test" && testPlay ? testPlay : round.play);

/** Seconds the ball takes to slide to the cup centre and sink. */
const DROP_TIME = 0.18;

/** The saved draft of hole N, if there is a readable one. A draft that no longer reads is thrown away. */
function loadDraft(holeNumber: number): Hole | null {
  try {
    const text = localStorage.getItem(draftKey(holeNumber));
    if (text === null) return null;
    const parsed = parseHole(text);
    if (parsed.ok) return parsed.hole;
    localStorage.removeItem(draftKey(holeNumber));
  } catch {
    // Storage blocked (private mode, file://): edits just aren't kept between visits.
  }
  return null;
}

function saveDraft(holeNumber: number, hole: Hole): void {
  try {
    localStorage.setItem(draftKey(holeNumber), serializeHole(hole));
  } catch {
    // Full or blocked: keep editing; the draft just isn't saved.
  }
}

function clearDraft(holeNumber: number): void {
  try {
    localStorage.removeItem(draftKey(holeNumber));
  } catch {
    // Nothing to clear.
  }
}

/** After any edit, write the hole being edited to its draft (once per change). */
function keepDraft(): void {
  if (!editor || savedDrafts.get(round.index) === editor.hole) return;
  saveDraft(round.number, editor.hole);
  savedDrafts.set(round.index, editor.hole);
}

function openEditor(): void {
  round.play.cancelAim();
  tabHeld = false;
  let ed = editors.get(round.index);
  if (!ed) {
    const draft = loadDraft(round.number);
    ed = new Editor(draft ?? round.hole);
    savedDrafts.set(round.index, ed.hole);
    if (draft) showToast(`Restored your saved edits to hole ${round.number}`, "info");
  }
  editors.set(round.index, ed);
  editor = ed;
  mode = "edit";
}

/** Export: download the hole being edited as a JSON file. */
function exportHole(ed: Editor): void {
  const name = holeFileName(round.number);
  const url = URL.createObjectURL(new Blob([serializeHole(ed.hole)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Exported ${name}`, "ok");
}

/** One hidden file picker for Import, made on first use. */
let filePicker: HTMLInputElement | null = null;

/** Import: pick a JSON file; a good one replaces the hole being edited, a bad one changes nothing and says why. */
function importHole(): void {
  if (!filePicker) {
    filePicker = document.createElement("input");
    filePicker.type = "file";
    filePicker.accept = ".json,application/json";
    filePicker.style.display = "none";
    document.body.append(filePicker);
    filePicker.addEventListener("change", async () => {
      const file = filePicker?.files?.[0];
      if (filePicker) filePicker.value = ""; // so the same file can be picked again
      if (!file || !editor) return;
      if (file.size > MAX_FILE_CHARS * 4) {
        showToast("That file is far too big to be a hole.", "error");
        return;
      }
      let text: string;
      try {
        text = await file.text();
      } catch {
        showToast("That file couldn't be read.", "error");
        return;
      }
      const parsed = parseHole(text);
      if (!parsed.ok) {
        showToast(parsed.error, "error");
        return;
      }
      editor.replaceHole(parsed.hole);
      showToast(`Imported ${file.name}`, "ok");
    });
  }
  filePicker.click();
}

/** Reset: the first click asks, a second click within a few seconds goes back to the original hole and drops the draft. */
function resetHole(ed: Editor): void {
  if (now() - resetArmedAt < RESET_CONFIRM) {
    resetArmedAt = -Infinity;
    ed.replaceHole(round.hole);
    clearDraft(round.number);
    savedDrafts.set(round.index, ed.hole);
    showToast(`Hole ${round.number} is back to the original`, "ok");
  } else {
    resetArmedAt = now();
    showToast("Click Reset again to throw away your edits", "info");
  }
}

function fileAction(action: FileAction, ed: Editor): void {
  if (action !== "reset") resetArmedAt = -Infinity;
  if (action === "export") exportHole(ed);
  else if (action === "import") importHole();
  else resetHole(ed);
}

function closeEditor(): void {
  editor?.cancelDrag();
  mode = "play";
}

/** P: play the edited hole as it stands, unless checkHole has something to say about it. */
function startTest(): void {
  if (!editor) return;
  editor.cancelDrag();
  if (editor.problems.length > 0) {
    showToast(CANT_TEST, "error");
    return;
  }
  testPlay = new Play(editor.hole);
  mode = "test";
}

/** Esc in test play: back to the editor, untouched. */
function endTest(): void {
  testPlay = null;
  mode = "edit";
}

function resize(): void {
  const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas.style.width = `${fit.cssW}px`;
  canvas.style.height = `${fit.cssH}px`;
  canvas.width = fit.pixelW;
  canvas.height = fit.pixelH;
  viewScale = fit.scale;
  ctx.setTransform(fit.scale, 0, 0, fit.scale, 0, 0);
}

/** Ground, slope chevrons, (grid), walls: the parts of a hole that look the same in every mode. */
function drawCourse(hole: Course, t: number, grid: boolean): void {
  if (art.course !== hole) art = new CourseArt(hole);
  art.drawGround(ctx, viewScale);
  for (const s of hole.slopes) drawSlopeArrows(ctx, s, hole.outline, t);
  if (grid) drawGrid(ctx);
  art.drawWalls(ctx, viewScale);
}

function renderEditor(ed: Editor, t: number): void {
  const hole = ed.hole;
  drawCourse(hole, t, true);
  // Whichever is further south (nearer the viewer) is drawn last.
  const teeInFront = hole.tee.y > hole.cup.y;
  if (teeInFront) drawFlag(ctx, hole.cup, t);
  drawTeeMarker(ctx, hole.tee);
  if (!teeInFront) drawFlag(ctx, hole.cup, t);
  // Shapes: red if something's wrong with them, dashed if selected or under the pointer.
  for (const kind of ["slope", "sand", "block"] as const) {
    const count = kind === "block" ? hole.blocks.length : kind === "sand" ? hole.sand.length : hole.slopes.length;
    for (let index = 0; index < count; index++) {
      const item = { kind, index };
      const poly = ed.itemPoly(item);
      if (ed.isBadItem(item)) drawItemOutline(ctx, poly, "bad");
      else if (sameItem(ed.selected, item)) drawItemOutline(ctx, poly, "selected");
      else if (sameItem(ed.hoverItem, item)) drawItemOutline(ctx, poly, "hover");
    }
  }
  if (ed.selectedSlope) drawSlopeBadge(ctx, ed.selectedSlope);
  if (ed.drawing) drawShapePreview(ctx, ed.tool, shapeFor(ed.tool, ed.drawing.from, ed.drawing.to), bigEnough(ed.tool, ed.drawing.from, ed.drawing.to));
  if (ed.isBad("green")) drawOutlineWarning(ctx, hole.outline);
  hole.outline.forEach((c, i) => drawCorner(ctx, c, handleState(cornerHandle(i), ed.dragging, ed.hover)));
  drawHandle(ctx, hole.tee, handleState("tee", ed.dragging, ed.hover), ed.isBad("tee"));
  drawHandle(ctx, hole.cup, handleState("cup", ed.dragging, ed.hover), ed.isBad("cup"));
  drawEditorHud(ctx, round.number, ed.tool, ed.problems.length === 0);
  drawToolbar(ctx, ed.tool);
  drawFileButtons(ctx, t - resetArmedAt < RESET_CONFIRM);
  drawParControl(ctx, hole.par);
  drawProblems(ctx, ed.problems);
  if (toast) drawToast(ctx, toast.text, toast.kind, t - toast.at);
  canvas.style.cursor =
    ed.dragging || ed.movingItem ? "grabbing"
    : ed.drawing ? "crosshair"
    : toolAt(pointer) || parButtonAt(pointer) || fileButtonAt(pointer) ? "pointer"
    : ed.hover ? "grab"
    : ed.hoverItem ? "move"
    : "";
}

/** A hole in play: course, aim line, ball (sliding into the cup once holed), flag, walls in front, debug overlay. */
function drawPlayfield(play: Play, t: number): void {
  const cup = play.course.cup;
  drawCourse(play.course, t, false);

  let ballPos: Vec;
  let ballSize = 1;
  if (play.holed) {
    const k = Math.min(1, play.holedFor / DROP_TIME);
    ballPos = { x: play.dropFrom.x + (cup.x - play.dropFrom.x) * k, y: play.dropFrom.y + (cup.y - play.dropFrom.y) * k };
    ballSize = 1 - 0.45 * k;
  } else {
    ballPos = play.ball.pos;
    if (play.pull) drawAim(ctx, ballPos, play.pull, play.aim);
  }

  // Whichever is further south (nearer the viewer) is drawn last.
  const ballInFront = !play.holed && ballPos.y > cup.y;
  if (ballInFront) drawFlag(ctx, cup, t);
  drawBall(ctx, ballPos, ballSize);
  if (!play.holed) drawOccluders(ctx, art.pieces, ballPos);
  if (!ballInFront) drawFlag(ctx, cup, t);
  if (debug) drawDebug(ctx, play);
}

function renderPlay(t: number): void {
  const play = round.play;
  drawPlayfield(play, t);
  drawTitle(ctx);
  drawHoleLabel(ctx, round.number, round.hole.par);
  drawStrokes(ctx, play.strokes);
  if (play.pull) drawPowerMeter(ctx, play.aim?.power ?? 0);
  if (play.holed) drawHoledBanner(ctx, play.strokes, play.holedFor, SCORECARD_DELAY);
  if (finalShown()) {
    drawFinalScreen(ctx, round.card, { appear: cardFor / 0.3, hover: overPlayAgain(), ready: round.canMoveOn });
  } else if (cardShown()) {
    // After a hole the card keeps room for its prompt from the start, so it doesn't jump when the prompt appears.
    const prompt = play.holed ? (round.canMoveOn ? moveOnPrompt(round.number + 1) : "") : null;
    drawScorecard(ctx, round.card, {
      title: play.holed ? holedMessage(play.strokes) : "Scorecard",
      current: round.index,
      prompt,
      appear: cardFor / 0.2,
    });
  }
  canvas.style.cursor = overPlayAgain() && round.canMoveOn ? "pointer" : "";
}

function renderTest(play: Play, par: number, t: number): void {
  drawPlayfield(play, t);
  drawTestHud(ctx, round.number, par, play.strokes);
  if (play.pull) drawPowerMeter(ctx, play.aim?.power ?? 0);
  if (play.holed) {
    drawHoledBanner(ctx, play.strokes, play.holedFor, Infinity); // no scorecard in test play: the banner stays
    if (play.holedFor >= RESTART_DELAY) drawTestAgain(ctx);
  }
  canvas.style.cursor = "";
}

function render(): void {
  const t = performance.now() / 1000;
  if (mode === "edit" && editor) renderEditor(editor, t);
  else if (mode === "test" && testPlay) renderTest(testPlay, shownHole().par, t);
  else renderPlay(t);
}

attachPointer(canvas, {
  down: (p) => {
    pointer = p;
    if (mode === "edit" && editor) {
      const tool = toolAt(p);
      const par = parButtonAt(p);
      const file = fileButtonAt(p);
      if (tool) editor.setTool(tool);
      else if (par) editor.changePar(par);
      else if (file) fileAction(file, editor);
      else editor.pointerDown(p);
    } else if (mode === "test" && testPlay) {
      if (!testPlay.holed) testPlay.pointerDown(p);
      else if (testPlay.holedFor >= RESTART_DELAY) testPlay.reset();
    } else if (!finalShown()) round.pointerDown(p);
    else if (overPlayAgain()) round.playAgain();
  },
  move: (p) => {
    pointer = p;
    if (mode === "edit") editor?.pointerMove(p);
    else activePlay().pointerMove(p);
  },
  up: (p) => {
    if (mode === "edit") editor?.pointerUp();
    else activePlay().pointerUp(p);
  },
  cancel: () => {
    if (mode === "edit") editor?.cancelDrag();
    else activePlay().cancelAim();
  },
});
// Editor-only mouse gestures: double-click an edge to add a corner, right-click a corner to remove it.
const eventToView = (e: MouseEvent): Vec => clientToView(e.clientX, e.clientY, canvas.getBoundingClientRect());
canvas.addEventListener("dblclick", (e) => {
  if (mode === "edit") editor?.addCornerAt(eventToView(e));
});
canvas.addEventListener("contextmenu", (e) => {
  if (mode !== "edit") return;
  e.preventDefault(); // no browser menu over the editor
  editor?.removeCornerAt(eventToView(e));
});

/** Arrow keys point the selected slope downhill that way. */
const ARROWS: Record<string, Vec> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

function editorKey(e: KeyboardEvent, ed: Editor): void {
  const k = e.key;
  if (e.ctrlKey || e.metaKey) {
    // Ctrl+S / Ctrl+O instead of the browser's save page / open file.
    if (k === "s" || k === "S") {
      e.preventDefault();
      fileAction("export", ed);
    } else if (k === "o" || k === "O") {
      e.preventDefault();
      fileAction("import", ed);
    }
    return;
  }
  if (k === "p" || k === "P") startTest();
  else if (k === "b" || k === "B") ed.setTool("block");
  else if (k === "s" || k === "S") ed.setTool("sand");
  else if (k === "l" || k === "L") ed.setTool("slope");
  else if (k in ARROWS) {
    e.preventDefault(); // don't scroll the page
    ed.setSlopeDir(ARROWS[k]);
  } else if (k === "[") ed.changeSlopeStrength(-1);
  else if (k === "]") ed.changeSlopeStrength(1);
  else if (k === "-" || k === "_") ed.changePar(-1);
  else if (k === "+" || k === "=") ed.changePar(1);
  else if (k === "Delete" || k === "Backspace") {
    e.preventDefault(); // Backspace mustn't navigate away
    ed.deleteSelected();
  }
}

window.addEventListener("keydown", (e) => {
  if (mode === "test") {
    if (e.key === "Escape") endTest();
    if ((e.key === "r" || e.key === "R") && testPlay) testPlay.reset();
    if (e.key === "d" || e.key === "D") debug = !debug;
    return;
  }
  if (e.key === "e" || e.key === "E") {
    if (mode === "edit") closeEditor();
    else openEditor();
    return;
  }
  if (mode === "edit") {
    if (editor) editorKey(e, editor);
    return;
  }
  if (e.key === "Tab") {
    e.preventDefault(); // keep focus where it is
    tabHeld = true;
  }
  if ((e.key === "Enter" || e.key === " ") && finalShown()) round.playAgain();
  if ((e.key === "r" || e.key === "R") && !round.finished) round.play.reset();
  if (e.key === "d" || e.key === "D") debug = !debug;
});
window.addEventListener("keyup", (e) => {
  if (e.key === "Tab") tabHeld = false;
});
window.addEventListener("blur", () => (tabHeld = false));
exposePuttApi({
  round,
  canvas,
  debug: () => debug,
  scorecard: cardShown,
  roundOver: finalShown,
  mode: () => mode,
  play: activePlay,
  shownHole,
  problems: () => (mode === "edit" && editor ? editor.problems.map((p) => p.message) : []),
  editor: () => (mode === "edit" ? editor : null),
  toast: () => (toast && now() - toast.at < TOAST_TIME ? toast.text : null),
});

if (editFromQuery(window.location.search)) openEditor();
window.addEventListener("resize", resize);
resize();
startLoop(
  PHYSICS_DT,
  (dt) => {
    if (mode === "play") round.update(dt);
    else if (mode === "test") testPlay?.update(dt);
    if (mode === "edit") keepDraft();
    cardFor = cardShown() ? cardFor + dt : 0;
  },
  render,
);
