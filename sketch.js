// ===================================================================
// PROCESSING FEE  _  Project B
// Creative Coding Lab F26  ·  Shruthi Swaminathan
//
// A camera with no viewfinder. You take a picture of yourself and you
// cannot see it. To see it you mix the chemistry and develop it, and
// every development damages the negative a little more.
//
// The class this project is built around is NEGATIVE.
// ===================================================================

let neg;              // Negative  _ the hard class
let dials = [];       // Dial      _ the four chemicals
let receipt;          // Receipt   _ only printed if you keep the picture

let cam;
let camReady = false;

// "STANDBY" / "EXPOSED" / "DEVELOPED" / "SAVED"
let stage = "STANDBY";

// ---------- layout, all centred ----------
let SHEET_W = 1200;
let SHEET_H = 900;
let ox = 0;
let oy = 0;
let fit = 1;          // shrinks the whole sheet so it always fits the window

let FRAME_W = 630;
let FRAME_H = 420;
let FRAME_X = 285;    // (1200 - 630) / 2
let FRAME_Y = 92;

let STATUS_Y = 548;   // what just happened
let STEP_Y = 588;     // what to do next, the big bright line
let NOTE_Y = 632;     // what the dial you are touching does

let DIAL_Y = 690;
let BTN_Y = 806;
let BTN_W = 190;
let BTN_H = 52;

let flash = 0;
let idle = 0;
let hoverNote = "";

// which dial the mouse grabbed. -1 is none.
// holding on to it means the cursor can wander off the dial mid drag
// and still keep turning it, which is what kept going wrong before.
let heldDial = -1;

// the ASCII ramp, darkest on the left, brightest on the right
let chars = [" ", ".", "-", "=", "+", "%", "O", "0", "$", "#", "@", "W"];
let GRID = 15;        // one character per 15 pixels. bigger means less face.

let INK = "#F2F0E8";
let RED = "#FF3B45";
let BLUE = "#7C8BFF";
let GRN = "#A6FF4D";
let DIM = "#A8B89B";
let LINE = "#3A4733";


function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("monospace");

  cam = createCapture(VIDEO);
  cam.size(640, 480);
  cam.hide();

  neg = new Negative();
  receipt = new Receipt();

  // four dials in one centred row
  let startX = 300;
  let gap = 200;
  dials.push(new Dial(startX, DIAL_Y, "DEVELOPER", 0.50, 1.80, 1.10,
    "TIME IN THE TANK. LONGER IS BRIGHTER. TOO LONG AND IT FOGS RED."));
  dials.push(new Dial(startX + gap, DIAL_Y, "TEMPERATURE", 0.40, 1.80, 1.05,
    "WARM RUNS MAGENTA AND HARD. COLD RUNS CYAN AND FLAT."));
  dials.push(new Dial(startX + gap * 2, DIAL_Y, "AGITATION", 0, 40, 10,
    "HOW HARD YOU SHAKE THE TANK. GRAIN, THEN STREAKS ACROSS THE FRAME."));
  dials.push(new Dial(startX + gap * 3, DIAL_Y, "FIXER AGE", 0, 1, 0.45,
    "OLD CHEMISTRY STAINS IN PATCHES AND EATS THE EDGES OF THE ROLL."));
}


function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}


function draw() {
  // the sheet is 1200 x 900. on a shorter window it is scaled down to
  // fit rather than running off the top and bottom.
  fit = min(width / SHEET_W, height / SHEET_H);
  if (fit > 1) {
    fit = 1;
  }
  ox = floor((width - SHEET_W * fit) / 2);
  oy = floor((height - SHEET_H * fit) / 2);

  if (cam.width > 0) {
    camReady = true;
  }

  // the canvas is left see through so the film strips behind the page
  // show around the edges of the interface
  clear();

  // ---- THE INVISIBLE CAPTURE -------------------------------------
  // the webcam is painted into the frame and read straight back with
  // get() in the SAME pass, then covered before this frame reaches
  // the screen. the picture is taken. nobody sees it.
  if (flash === 2) {
    image(cam, ox + FRAME_X * fit, oy + FRAME_Y * fit, FRAME_W * fit, FRAME_H * fit);
    neg.expose(get(ox + FRAME_X * fit, oy + FRAME_Y * fit, FRAME_W * fit, FRAME_H * fit));
    stage = "EXPOSED";
  }
  if (flash > 0) {
    flash = flash - 1;
  }

  push();
  translate(ox, oy);
  scale(fit);

  // a dark panel laid over the film so the interface stays readable
  noStroke();
  fill(6, 8, 20, 232);
  rect(120, 14, 960, 874);

  drawHeader();
  drawFrame();
  drawSteps();
  drawChemistry();
  drawButtons();
  if (stage === "SAVED") {
    receipt.display(285, 884, 630);
  }

  pop();

  drawScanlines();

  idle = idle + 1;
  if (idle > 2700 && stage !== "STANDBY") {
    reset();
  }
}


// ===================================================================
// NEGATIVE
// ===================================================================
class Negative {
  constructor() {
    this.latent = null;   // what the camera caught. never altered.
    this.image = null;    // what came out of the tank this time
    this.wear = 0;        // permanent damage, grows every run
    this.runs = 0;
    this.ruin = 0;        // how far the last run was pushed past sense
  }

  expose(shot) {
    this.latent = shot;
    this.image = null;
    this.wear = 0;
    this.runs = 0;
    this.ruin = 0;
  }

  hasFrame() {
    if (this.latent === null) {
      return false;
    }
    return true;
  }

  develop(dev, temp, agit, age) {
    let out = this.latent.get();    // a COPY. the original survives.
    out.loadPixels();

    // ---- HOW FAR PAST SENSE ARE THE DIALS ------------------------
    // inside the normal band each chemical just changes the picture.
    // out at the ends it stops being chemistry and starts being damage.
    let ruin = 0;
    if (dev > 1.45) { ruin = ruin + (dev - 1.45) * 2.4; }
    if (dev < 0.72) { ruin = ruin + (0.72 - dev) * 2.4; }
    if (temp > 1.45) { ruin = ruin + (temp - 1.45) * 2.2; }
    if (temp < 0.66) { ruin = ruin + (0.66 - temp) * 2.2; }
    if (agit > 28) { ruin = ruin + (agit - 28) * 0.075; }
    if (age > 0.80) { ruin = ruin + (age - 0.80) * 3.2; }
    this.ruin = ruin;

    let grain = agit + this.wear * 16 + ruin * 45;
    let soft = 1 - this.wear * 0.17;
    if (soft < 0.35) {
      soft = 0.35;
    }

    // every run puts the stains somewhere new
    let seedA = random(1000);
    let seedB = random(1000);

    // THE LOOKUP TABLES.
    // the leaks need to know where a pixel sits, not just how bright
    // it is, otherwise they come out as a flat grade over the whole
    // frame instead of as stains. working that out with sin() for
    // every pixel is three hundred thousand sums. instead the waves
    // are worked out once per column and once per row, which is about
    // a thousand, and the loop just reads them.
    let colWave = [];
    for (let c = 0; c < out.width; c++) {
      colWave.push(sin(c * 0.013 + seedA));
    }
    let rowWave = [];
    let surgeWave = [];
    for (let w = 0; w < out.height; w++) {
      rowWave.push(sin(w * 0.017 + seedB));
      surgeWave.push(sin(w * 0.35 + seedB));
    }

    for (let i = 0; i < out.pixels.length; i = i + 4) {
      // where this pixel is on the frame
      let p = i / 4;
      let col = p % out.width;
      let row = (p - col) / out.width;

      let r = out.pixels[i];
      let g = out.pixels[i + 1];
      let b = out.pixels[i + 2];

      // 1. DEVELOPER _ time in the tank, so exposure
      r = r * dev;
      g = g * dev;
      b = b * dev;

      // left in too long and the whole frame fogs, and the fog is red
      let over = dev - 1.15;
      if (over > 0) {
        r = r + over * 150;
        g = g + over * 40;
        b = b + over * 18;
      }

      // 2. TEMPERATURE _ contrast, pushed away from mid grey
      r = (r - 128) * temp * soft + 128;
      g = (g - 128) * temp * soft + 128;
      b = (b - 128) * temp * soft + 128;

      // warm chemistry runs magenta, cold chemistry runs cyan
      let cast = (temp - 1.05) * 125;
      r = r + cast;
      b = b - cast;

      // 3. FIXER AGE _ the leak, in patches rather than evenly
      let patch = 0.55 + 0.45 * colWave[col] * rowWave[row];
      let lum = (r + g + b) / 3;
      let leak = map(lum, 0, 255, -1, 1);
      let bleed = 135 * age * patch;
      r = r + leak * bleed;
      b = b - leak * bleed;
      if (leak > 0) {
        g = g - leak * bleed * 0.5;   // pulling green down turns yellow into red
      }

      // the edges of a roll always go first
      let edge = 0;
      if (col < 70) {
        edge = (70 - col) / 70;
      }
      if (col > out.width - 70) {
        edge = (col - (out.width - 70)) / 70;
      }
      r = r + edge * age * 175;
      b = b - edge * age * 65;

      // 4. AGITATION _ grain, and surge marks across the frame
      let n = random(-grain, grain);
      let surge = surgeWave[row] * agit * 1.2;
      r = r + n + surge;
      g = g + n + surge * 0.55;
      b = b + n + surge * 0.25;

      // ---- THE RUIN --------------------------------------------
      // only happens out at the ends of the dials. the emulsion
      // blisters in patches and lifts off the roll in bands.
      if (ruin > 0) {
        let rot = ruin * (0.5 + 0.5 * colWave[col] * rowWave[row]);
        if (rot > 0.5) {
          r = r + 170 * rot;
          g = g - 70 * rot;
          b = b - 100 * rot;
        }
        if (ruin > 0.85 && surgeWave[row] > 0.84) {
          r = 250;
          g = 242;
          b = 226;
        }
      }

      out.pixels[i] = r;
      out.pixels[i + 1] = g;
      out.pixels[i + 2] = b;
      out.pixels[i + 3] = 255;
    }

    out.updatePixels();
    this.image = out;
    this.runs = this.runs + 1;
    this.wear = this.wear + 0.20;   // cannot be undone
  }
}


// ===================================================================
// DIAL
// ===================================================================
class Dial {
  constructor(x, y, label, lo, hi, start, note) {
    this.x = x;
    this.y = y;
    this.label = label;
    this.lo = lo;
    this.hi = hi;
    this.value = start;
    this.note = note;
    this.r = 42;

    // where the mouse grabbed, and what the value was at that moment
    this.grabX = 0;
    this.grabValue = start;
  }

  // a generous target. the old one was the size of the dial itself,
  // which is hard to hit on a trackpad.
  over() {
    if (dist(sheetX(), sheetY(), this.x, this.y) < this.r + 30) {
      return true;
    }
    return false;
  }

  grab() {
    this.grabX = sheetX();
    this.grabValue = this.value;
  }

  // dragging is RELATIVE to where you grabbed, so the needle never
  // jumps to the cursor, and 240 pixels covers the whole range
  drag() {
    let moved = sheetX() - this.grabX;
    this.value = this.grabValue + (moved / 240) * (this.hi - this.lo);
    if (this.value < this.lo) {
      this.value = this.lo;
    }
    if (this.value > this.hi) {
      this.value = this.hi;
    }
    idle = 0;
  }

  // the far ends of the travel, where the chemistry turns into damage
  danger() {
    let f = map(this.value, this.lo, this.hi, 0, 1);
    if (f < 0.12 || f > 0.88) {
      return true;
    }
    return false;
  }

  // a sweep of short straight steps. 270 degrees, not 180, so there
  // is somewhere to go at both ends.
  sweep(from, to, rad) {
    let steps = 36;
    for (let i = 0; i < steps; i++) {
      let a1 = map(i, 0, steps, from, to);
      let a2 = map(i + 1, 0, steps, from, to);
      line(this.x + cos(radians(a1)) * rad, this.y + sin(radians(a1)) * rad,
        this.x + cos(radians(a2)) * rad, this.y + sin(radians(a2)) * rad);
    }
  }

  display(held) {
    let a = map(this.value, this.lo, this.hi, 135, 405);

    // the empty track
    noFill();
    strokeWeight(4);
    stroke(LINE);
    this.sweep(135, 405, this.r);

    // how far along you have turned it
    if (this.danger() === true) {
      stroke(RED);
    } else {
      stroke(BLUE);
    }
    strokeWeight(5);
    this.sweep(135, a, this.r);

    // the needle
    strokeWeight(4);
    stroke(INK);
    line(this.x, this.y,
      this.x + cos(radians(a)) * (this.r - 6),
      this.y + sin(radians(a)) * (this.r - 6));

    // the hub, filled in while you are holding it
    noStroke();
    if (held === true) {
      fill(GRN);
      circle(this.x, this.y, 16);
    } else {
      fill(RED);
      circle(this.x, this.y, 10);
    }

    fill(DIM);
    textAlign(CENTER);
    textSize(15);
    text(this.label, this.x, this.y + this.r + 32);

    if (this.danger() === true) {
      fill(RED);
    } else {
      fill(GRN);
    }
    textSize(24);
    text(this.readout(), this.x, this.y + this.r + 60);
    textAlign(LEFT);
  }

  readout() {
    return "" + (floor(this.value * 100) / 100);
  }
}


// ===================================================================
// RECEIPT  _ only built if someone keeps the picture
// ===================================================================
class Receipt {
  constructor() {
    this.labels = [];
    this.values = [];
  }

  clear() {
    this.labels = [];
    this.values = [];
  }

  addLine(label, value) {
    this.labels.push(label);
    this.values.push(value);
  }

  // every number here already existed
  build(n, d) {
    this.clear();
    this.addLine("DEV", "" + (floor(d[0].value * 100) / 100));
    this.addLine("TEMP", "" + (floor(d[1].value * 100) / 100));
    this.addLine("AGIT", "" + floor(d[2].value));
    this.addLine("FIXER", "" + (floor(d[3].value * 100) / 100));
    this.addLine("RUNS", "" + n.runs);
    this.addLine("LOST", floor(n.wear * 100) + "%");
  }

  display(x, y, w) {
    noStroke();
    textSize(13);
    fill(RED);
    textAlign(LEFT);
    text("KEPT " + nowStamp(), x, y);
    textAlign(CENTER);
    for (let i = 0; i < this.labels.length; i++) {
      let cx = x + 130 + i * 95;
      fill(DIM);
      text(this.labels[i], cx, y - 16);
      fill(GRN);
      textSize(17);
      text(this.values[i], cx, y + 4);
      textSize(13);
    }
    textAlign(LEFT);
  }
}


// ===================================================================
// INTERFACE
// ===================================================================

function drawHeader() {
  noStroke();
  fill(RED);
  textSize(42);
  textAlign(CENTER);
  text("PROCESSING FEE", SHEET_W / 2, 66);

  // camera state as a dot, not a sentence
  if (camReady === true) {
    fill(GRN);
  } else {
    fill(RED);
  }
  circle(FRAME_X + 8, 52, 11);
  textAlign(LEFT);
}

function drawFrame() {
  noStroke();
  fill(10, 12, 18);
  rect(FRAME_X, FRAME_Y, FRAME_W, FRAME_H);

  if (stage === "DEVELOPED" || stage === "SAVED") {
    if (neg.image !== null) {
      image(neg.image, FRAME_X, FRAME_Y, FRAME_W, FRAME_H);
    }
  } else {
    drawBlindViewfinder();
  }

  // corner brackets only
  stroke(RED);
  strokeWeight(3);
  noFill();
  let L = 24;
  line(FRAME_X, FRAME_Y + L, FRAME_X, FRAME_Y);
  line(FRAME_X, FRAME_Y, FRAME_X + L, FRAME_Y);
  line(FRAME_X + FRAME_W - L, FRAME_Y, FRAME_X + FRAME_W, FRAME_Y);
  line(FRAME_X + FRAME_W, FRAME_Y, FRAME_X + FRAME_W, FRAME_Y + L);
  line(FRAME_X + FRAME_W, FRAME_Y + FRAME_H - L, FRAME_X + FRAME_W, FRAME_Y + FRAME_H);
  line(FRAME_X + FRAME_W, FRAME_Y + FRAME_H, FRAME_X + FRAME_W - L, FRAME_Y + FRAME_H);
  line(FRAME_X + L, FRAME_Y + FRAME_H, FRAME_X, FRAME_Y + FRAME_H);
  line(FRAME_X, FRAME_Y + FRAME_H, FRAME_X, FRAME_Y + FRAME_H - L);
  noStroke();
}

function drawBlindViewfinder() {
  let cx = FRAME_X + FRAME_W / 2;
  let cy = FRAME_Y + FRAME_H / 2;

  if (stage === "EXPOSED") {
    noStroke();
    fill(26, 28, 34, 195);
    rect(FRAME_X, FRAME_Y, FRAME_W, FRAME_H);
    fill(DIM);
    textAlign(CENTER);
    textSize(26);
    text("LATENT", cx, cy + 8);
    textAlign(LEFT);
    return;
  }

  if (camReady === true) {
    drawAscii();
  }

  stroke(GRN);
  strokeWeight(1.6);
  noFill();
  circle(cx, cy, 52);
  line(cx - 44, cy, cx - 16, cy);
  line(cx + 16, cy, cx + 44, cy);
  line(cx, cy - 44, cx, cy - 16);
  line(cx, cy + 16, cx, cy + 44);
  noStroke();
}

// ===================================================================
// THE THERMAL PREVIEW
// Not a viewfinder. The camera is read one pixel every GRID pixels,
// that pixel's brightness picks a character, and then the brightness
// is knocked about at random before it picks. So there is a person
// shaped thing on screen and no face in it.
// ===================================================================
function drawAscii() {
  cam.loadPixels();
  if (cam.pixels.length < 4) {
    return;
  }

  noStroke();
  textAlign(LEFT);
  textSize(GRID);

  // cold ground, so the warm things stand out of it
  fill(5, 9, 34);
  rect(FRAME_X, FRAME_Y, FRAME_W, FRAME_H);

  for (let y = 0; y < FRAME_H; y = y + GRID) {
    for (let x = 0; x < FRAME_W; x = x + GRID) {
      // the matching pixel in the camera image
      let camX = floor(map(x, 0, FRAME_W, 0, cam.width));
      let camY = floor(map(y, 0, FRAME_H, 0, cam.height));

      // pixels is one long list, 4 numbers per pixel: R G B A
      let i = (camX + camY * cam.width) * 4;

      let r = cam.pixels[i];
      let g = cam.pixels[i + 1];
      let b = cam.pixels[i + 2];
      let avg = (r + g + b) / 3;

      // the static. this is what destroys the face.
      avg = avg + random(-60, 60);
      if (avg < 0) {
        avg = 0;
      }
      if (avg > 255) {
        avg = 255;
      }

      let c = floor(map(avg, 0, 255, 0, chars.length - 1));

      // one cell in eight is a dead sensor cell, and reads as cold
      if (random(1) < 0.12) {
        c = floor(random(chars.length));
        fill(40, 50, 170, 150);
      } else {
        heat(avg);
      }

      text(chars[c], FRAME_X + x, FRAME_Y + y + GRID);
    }
  }

  // the calibration sweep, the way a thermal camera re-zeroes itself
  noStroke();
  fill(220, 235, 255, 16);
  rect(FRAME_X, FRAME_Y + (frameCount * 2) % FRAME_H, FRAME_W, 16);
}

// ---- the heat ramp -------------------------------------------------
// cold is deep blue, then violet, then red, then orange, then white.
// four bands, and map() slides the colour along inside each one.
function heat(v) {
  if (v < 64) {
    fill(map(v, 0, 64, 8, 62), map(v, 0, 64, 8, 22), map(v, 0, 64, 48, 158), 215);
    return;
  }
  if (v < 128) {
    fill(map(v, 64, 128, 62, 205), map(v, 64, 128, 22, 36), map(v, 64, 128, 158, 92), 225);
    return;
  }
  if (v < 192) {
    fill(map(v, 128, 192, 205, 255), map(v, 128, 192, 36, 142), map(v, 128, 192, 92, 20), 235);
    return;
  }
  fill(255, map(v, 192, 255, 142, 248), map(v, 192, 255, 20, 198), 245);
}


// ===================================================================
// THE INSTRUCTIONS
// Film photography is not something most people have done, so the
// piece has to say what to do out loud rather than wait to be solved.
// ===================================================================
function drawSteps() {
  noStroke();
  textAlign(CENTER);

  // what just happened
  fill(DIM);
  textSize(17);
  if (stage === "STANDBY") {
    text("THIS IS NOT THE PICTURE. THE CAMERA SEES MORE THAN YOU DO.", SHEET_W / 2, STATUS_Y);
  }
  if (stage === "EXPOSED") {
    text("A PHOTOGRAPH OF YOU EXISTS. NOBODY HAS SEEN IT, INCLUDING YOU.", SHEET_W / 2, STATUS_Y);
  }
  if (stage === "DEVELOPED" || stage === "SAVED") {
    text("DEVELOPED " + neg.runs + "x  _  THE NEGATIVE HAS LOST " + floor(neg.wear * 100) + "%", SHEET_W / 2, STATUS_Y);
  }

  // what to do next
  fill(GRN);
  textSize(23);
  if (stage === "STANDBY") {
    text("1.  PRESS SHUTTER", SHEET_W / 2, STEP_Y);
  }
  if (stage === "EXPOSED") {
    text("2.  DRAG THE FOUR DIALS, THEN PRESS DEVELOP", SHEET_W / 2, STEP_Y);
  }
  if (stage === "DEVELOPED") {
    text("3.  DEVELOP AGAIN FOR A WORSE ONE, OR KEEP IT", SHEET_W / 2, STEP_Y);
  }
  if (stage === "SAVED") {
    text("SAVED TO YOUR DOWNLOADS  _  PRESS NEW FRAME", SHEET_W / 2, STEP_Y);
  }
  textAlign(LEFT);
}

function drawChemistry() {
  hoverNote = "";
  for (let i = 0; i < dials.length; i++) {
    // only drag while the button is actually down. if a mouse up ever
    // goes missing, this lets go rather than leaving a dial stuck to
    // the cursor.
    if (i === heldDial) {
      if (mouseIsPressed === true) {
        dials[i].drag();
      } else {
        heldDial = -1;
      }
    }
    if (dials[i].over() === true || i === heldDial) {
      hoverNote = dials[i].note;
    }
    dials[i].display(i === heldDial);
  }

  // what the dial under your hand actually does
  textAlign(CENTER);
  textSize(15);
  if (hoverNote === "") {
    fill(LINE);
    text("DRAG A DIAL SIDEWAYS TO MIX THE CHEMISTRY", SHEET_W / 2, NOTE_Y);
  } else {
    fill(BLUE);
    text(hoverNote, SHEET_W / 2, NOTE_Y);
  }
  textAlign(LEFT);
}

function drawButtons() {
  drawButton(buttonX(0), BTN_Y, "SHUTTER", stage === "STANDBY");
  drawButton(buttonX(1), BTN_Y, "DEVELOP", stage === "EXPOSED" || stage === "DEVELOPED");
  drawButton(buttonX(2), BTN_Y, "KEEP IT", stage === "DEVELOPED");
  drawButton(buttonX(3), BTN_Y, "NEW FRAME", stage !== "STANDBY");
}

function buttonX(i) {
  let gap = 16;
  let total = BTN_W * 4 + gap * 3;
  let x0 = (SHEET_W - total) / 2;
  return x0 + (BTN_W + gap) * i;
}

function drawButton(x, y, label, on) {
  noFill();
  if (on === true) {
    stroke(RED);
    strokeWeight(2.4);
  } else {
    stroke(LINE);
    strokeWeight(1.2);
  }
  rect(x, y, BTN_W, BTN_H);
  noStroke();
  if (on === true) {
    fill(RED);
  } else {
    fill(LINE);
  }
  textAlign(CENTER);
  textSize(18);
  text(label, x + BTN_W / 2, y + BTN_H / 2 + 7);
  textAlign(LEFT);
}

function drawScanlines() {
  // only over the panel, so the film around it stays clean. drawn out
  // here rather than inside the scale() so the lines stay one pixel.
  let x1 = ox + 120 * fit;
  let x2 = ox + 1080 * fit;
  let y1 = oy + 14 * fit;
  let y2 = oy + 888 * fit;

  stroke(0, 0, 0, 62);
  strokeWeight(1);
  for (let y = y1; y < y2; y = y + 3) {
    line(x1, y, x2, y);
  }
  noStroke();
}


// ===================================================================
// INPUT
// ===================================================================

function mousePressed() {
  idle = 0;
  let mx = sheetX();
  let my = sheetY();

  // grab a dial and hold it until the mouse is let go
  for (let i = 0; i < dials.length; i++) {
    if (dials[i].over() === true) {
      heldDial = i;
      dials[i].grab();
    }
  }

  if (inside(mx, my, buttonX(0), BTN_Y, BTN_W, BTN_H) === true) {
    if (stage === "STANDBY") {
      shoot();
    }
  }
  if (inside(mx, my, buttonX(1), BTN_Y, BTN_W, BTN_H) === true) {
    if (stage === "EXPOSED" || stage === "DEVELOPED") {
      runDevelop();
    }
  }
  if (inside(mx, my, buttonX(2), BTN_Y, BTN_W, BTN_H) === true) {
    if (stage === "DEVELOPED") {
      keepIt();
    }
  }
  if (inside(mx, my, buttonX(3), BTN_Y, BTN_W, BTN_H) === true) {
    if (stage !== "STANDBY") {
      reset();
    }
  }
}

function mouseReleased() {
  heldDial = -1;
}

function keyPressed() {
  idle = 0;
  if (key === " ") {
    if (stage === "STANDBY") {
      shoot();
    }
  }
  if (key === "r" || key === "R") {
    reset();
  }
}

// the mouse in sheet coordinates, undoing the translate and the scale
function sheetX() {
  return (mouseX - ox) / fit;
}

function sheetY() {
  return (mouseY - oy) / fit;
}

function inside(px, py, x, y, w, h) {
  if (px > x && px < x + w && py > y && py < y + h) {
    return true;
  }
  return false;
}

function shoot() {
  flash = 3;
}

function runDevelop() {
  if (neg.hasFrame() === true) {
    neg.develop(dials[0].value, dials[1].value, dials[2].value, dials[3].value);
    stage = "DEVELOPED";
  }
}

function keepIt() {
  receipt.build(neg, dials);
  stage = "SAVED";
  save(neg.image, "processing-fee-" + floor(random(10000)) + ".png");
}

function reset() {
  stage = "STANDBY";
  neg = new Negative();
  receipt.clear();
  heldDial = -1;
  idle = 0;
}

function nowStamp() {
  return hour() + ":" + twoDigits(minute()) + ":" + twoDigits(second());
}

function twoDigits(n) {
  if (n < 10) {
    return "0" + n;
  }
  return "" + n;
}
