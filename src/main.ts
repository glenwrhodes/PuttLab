import type { Course } from "./core/course";
import { HOLES, type Hole } from "./core/holes";
import { PHYSICS_DT } from "./core/physics";
import type { Vec } from "./core/vec";
import { clientToView, fitView } from "./core/viewport";
import { Editor, bigEnough, cornerHandle, editFromQuery, sameItem, shapeFor } from "./editor/editor";
import { attachPointer } from "./game/input";
import { startLoop } from "./game/loop";
import { SCORECARD_DELAY } from "./game/play";
import { exposePuttApi } from "./game/puttApi";
import { Round, holeFromQuery } from "./game/round";
import { debugFromQuery } from "./game/trace";
import { drawDebug } from "./render/debug";
import { drawAim, drawPowerMeter } from "./render/aim";
import { drawBall } from "./render/ball";
import { CourseArt } from "./render/course";
import { drawFlag } from "./render/cup";
import {
  drawCorner,
  drawEditorHud,
  drawGrid,
  drawHandle,
  drawItemOutline,
  drawOutlineWarning,
  drawProblems,
  drawShapePreview,
  drawTeeMarker,
  drawToolbar,
  handleState,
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

/** Playing the round, or editing the current hole (?edit=1, or E). */
let mode: "play" | "edit" = "play";
/** One editor per hole, kept while the page is open, so going back to play and returning keeps your edits. */
const editors = new Map<number, Editor>();
let editor: Editor | null = null;

/** Tab is held down: show the scorecard over the hole. */
let tabHeld = false;
/** Seconds the scorecard has been on screen (0 when hidden), for its pop-in. */
let cardFor = 0;
/** The card is up after each hole (once the banner has had its moment) and whenever Tab is held. */
const cardShown = (): boolean => mode === "play" && (tabHeld || round.cardDue);
/** After the last hole the final screen replaces the card: total, Play again, copyright. */
const finalShown = (): boolean => mode === "play" && round.finished && round.cardDue;
/** Last pointer position in game pixels, for the Play again button's hover. */
let pointer: Vec = { x: -1, y: -1 };
const overPlayAgain = (): boolean => finalShown() && inBox(pointer, finalLayout().button);
/** The hole drawn on screen: the editor's copy while editing, otherwise the hole being played. */
const shownHole = (): Hole => (mode === "edit" && editor ? editor.hole : round.hole);

/** Seconds the ball takes to slide to the cup centre and sink. */
const DROP_TIME = 0.18;

function openEditor(): void {
  round.play.cancelAim();
  tabHeld = false;
  editor = editors.get(round.index) ?? new Editor(round.hole);
  editors.set(round.index, editor);
  mode = "edit";
}

function closeEditor(): void {
  editor?.cancelDrag();
  mode = "play";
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

/** Ground, slope chevrons, (grid), walls: the parts of a hole that look the same in both modes. */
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
  // Blocks and traps: red if something's wrong with them, dashed if selected or under the pointer.
  for (const kind of ["sand", "block"] as const) {
    (kind === "block" ? hole.blocks : hole.sand).forEach((poly, index) => {
      const item = { kind, index };
      if (ed.isBadItem(item)) drawItemOutline(ctx, poly, "bad");
      else if (sameItem(ed.selected, item)) drawItemOutline(ctx, poly, "selected");
      else if (sameItem(ed.hoverItem, item)) drawItemOutline(ctx, poly, "hover");
    });
  }
  if (ed.drawing) drawShapePreview(ctx, ed.tool, shapeFor(ed.tool, ed.drawing.from, ed.drawing.to), bigEnough(ed.tool, ed.drawing.from, ed.drawing.to));
  if (ed.isBad("green")) drawOutlineWarning(ctx, hole.outline);
  hole.outline.forEach((c, i) => drawCorner(ctx, c, handleState(cornerHandle(i), ed.dragging, ed.hover)));
  drawHandle(ctx, hole.tee, handleState("tee", ed.dragging, ed.hover), ed.isBad("tee"));
  drawHandle(ctx, hole.cup, handleState("cup", ed.dragging, ed.hover), ed.isBad("cup"));
  drawEditorHud(ctx, round.number, ed.tool, ed.problems.length === 0);
  drawToolbar(ctx, ed.tool);
  drawProblems(ctx, ed.problems);
  canvas.style.cursor =
    ed.dragging || ed.movingItem ? "grabbing"
    : ed.drawing ? "crosshair"
    : toolAt(pointer) ? "pointer"
    : ed.hover ? "grab"
    : ed.hoverItem ? "move"
    : "";
}

function renderPlay(t: number): void {
  const play = round.play;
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

function render(): void {
  const t = performance.now() / 1000;
  if (mode === "edit" && editor) renderEditor(editor, t);
  else renderPlay(t);
}

attachPointer(canvas, {
  down: (p) => {
    pointer = p;
    if (mode === "edit") {
      const tool = toolAt(p);
      if (tool) editor?.setTool(tool);
      else editor?.pointerDown(p);
    } else if (!finalShown()) round.pointerDown(p);
    else if (overPlayAgain()) round.playAgain();
  },
  move: (p) => {
    pointer = p;
    if (mode === "edit") editor?.pointerMove(p);
    else round.play.pointerMove(p);
  },
  up: (p) => {
    if (mode === "edit") editor?.pointerUp();
    else round.play.pointerUp(p);
  },
  cancel: () => {
    if (mode === "edit") editor?.cancelDrag();
    else round.play.cancelAim();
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
window.addEventListener("keydown", (e) => {
  if (e.key === "e" || e.key === "E") {
    if (mode === "edit") closeEditor();
    else openEditor();
    return;
  }
  if (mode === "edit") {
    if (e.key === "b" || e.key === "B") editor?.setTool("block");
    if (e.key === "s" || e.key === "S") editor?.setTool("sand");
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault(); // Backspace mustn't navigate away
      editor?.deleteSelected();
    }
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
  shownHole,
  problems: () => (mode === "edit" && editor ? editor.problems.map((p) => p.message) : []),
  editor: () => (mode === "edit" ? editor : null),
});

if (editFromQuery(window.location.search)) openEditor();
window.addEventListener("resize", resize);
resize();
startLoop(
  PHYSICS_DT,
  (dt) => {
    if (mode === "play") round.update(dt);
    cardFor = cardShown() ? cardFor + dt : 0;
  },
  render,
);
