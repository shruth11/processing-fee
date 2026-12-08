// ===================================================================
// PROCESSING FEE   Project B   Creative Coding Lab F26
// Shruthi Swaminathan
//
// A camera with no viewfinder. It photographs you and never shows you
// the photograph. To see it you mix the chemistry and develop it, and
// every development damages the negative a little more.
//
// Classes: Negative (the main one), Dial, Receipt.
// ===================================================================

let neg;
let dials = [];
let receipt;

let cam;
let camReady = false;

// "STANDBY" "EXPOSED" "DEVELOPING" "DONE" "SAVED"
let stage = "STANDBY";
let mixed = false;      // have they touched a dial yet
let held = -1;          // which dial the mouse has hold of, -1 for none
let timer = 0;          // counts the frames the picture is in the tank
let flash = 0;
let idle = 0;

let WAIT = 180;         // three seconds in the tank at 60 frames a second

// layout, all inside a 1200 x 900 sheet that gets scaled to the window
let SW = 1200;
let SH = 900;
let ox = 0;
let oy = 0;
let fit = 1;

let FX = 285;
let FY = 86;
let FW = 630;
let FH = 420;

let DIAL_Y = 700;
let BTN_Y = 812;
let BTN_W = 190;
let BTN_H = 52;

let chars = [" ", ".", "-", "=", "+", "%", "O", "0", "$", "#", "@", "W"];
let GRID = 15;

let INK = "#F2F0E8";
let RED = "#FF3B45";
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

  dials.push(new Dial(300, "DEVELOPER", 0.5, 1.8, 1.1, "LONGER = BRIGHTER"));
  dials.push(new Dial(500, "TEMPERATURE", 0.4, 1.8, 1.05, "HOTTER = HARDER"));
  dials.push(new Dial(700, "AGITATION", 0, 40, 10, "SHAKE = GRAIN"));
  dials.push(new Dial(900, "FIXER AGE", 0, 1, 0.45, "OLDER = STAINS"));
}


function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}


function draw() {
  fit = min(width / SW, height / SH);
  if (fit > 1) { fit = 1; }
  ox = floor((width - SW * fit) / 2);
  oy = floor((height - SH * fit) / 2);

  if (cam.width > 0) { camReady = true; }

  clear();

  // THE INVISIBLE CAPTURE. the webcam is painted into the frame and
  // read straight back with get() in the SAME pass, then covered by
  // the interface before the frame ever reaches the screen.
  if (flash === 2) {
    image(cam, ox + FX * fit, oy + FY * fit, FW * fit, FH * fit);
    neg.expose(get(ox + FX * fit, oy + FY * fit, FW * fit, FH * fit));
    stage = "EXPOSED";
  }
  if (flash > 0) { flash = flash - 1; }

  // the clock on the tank
  if (stage === "DEVELOPING") {
    timer = timer + 1;
    if (timer >= WAIT) { stage = "DONE"; }
  }

  push();
  translate(ox, oy);
  scale(fit);

  noStroke();
  fill(6, 8, 20, 232);
  rect(120, 14, 960, 874);

  fill(RED);
  textAlign(CENTER);
  textSize(42);
  text("PROCESSING FEE", SW / 2, 62);

  drawFrame();
  drawWords();
  drawDials();
  drawButtons();
  if (stage === "SAVED") { receipt.display(); }
  pop();

  drawScanlines();

  idle = idle + 1;
  if (idle > 2700 && stage !== "STANDBY") { reset(); }
}


// ===================================================================
// NEGATIVE  _  holds the picture and does the chemistry
// ===================================================================
class Negative {
  constructor() {
    this.shot = 0;          // the frame the camera caught, never altered
    this.image = 0;         // what came out of the tank this run
    this.loaded = false;    // is there a picture in here yet
    this.wear = 0;          // permanent damage, grows every run
    this.runs = 0;
    this.ruin = 0;          // how far past sense the dials were pushed
  }

  expose(frame) {
    this.shot = frame;
    this.loaded = true;
    this.wear = 0;
    this.runs = 0;
    this.ruin = 0;
  }

  develop(dev, temp, agit, age) {
    let out = this.shot.get();    // a COPY, so the original survives
    out.loadPixels();

    // how far past sense each dial is. inside the normal band the
    // chemicals just change the picture. at the ends they destroy it.
    let ruin = 0;
    if (dev > 1.45) { ruin = ruin + (dev - 1.45) * 2.4; }
    if (dev < 0.72) { ruin = ruin + (0.72 - dev) * 2.4; }
    if (temp > 1.45) { ruin = ruin + (temp - 1.45) * 2.2; }
    if (temp < 0.66) { ruin = ruin + (0.66 - temp) * 2.2; }
    if (agit > 28) { ruin = ruin + (agit - 28) * 0.075; }
    if (age > 0.8) { ruin = ruin + (age - 0.8) * 3.2; }
    this.ruin = ruin;

    let grain = agit + this.wear * 16 + ruin * 45;
    let soft = 1 - this.wear * 0.17;
    if (soft < 0.35) { soft = 0.35; }

    // LOOKUP TABLES. the stains need to know WHERE a pixel is, not
    // just how bright it is. working that out with sin() for every
    // pixel is 300,000 sums, so instead it is worked out once per
    // column and once per row and the big loop just reads the arrays.
    let seedA = random(1000);
    let seedB = random(1000);
    let colWave = [];
    let rowWave = [];
    let bandWave = [];
    for (let c = 0; c < out.width; c++) {
      colWave.push(sin(c * 0.013 + seedA));
    }
    for (let w = 0; w < out.height; w++) {
      rowWave.push(sin(w * 0.017 + seedB));
      bandWave.push(sin(w * 0.35 + seedB));
    }

    for (let i = 0; i < out.pixels.length; i = i + 4) {
      let p = i / 4;
      let col = p % out.width;
      let row = (p - col) / out.width;

      let r = out.pixels[i];
      let g = out.pixels[i + 1];
      let b = out.pixels[i + 2];

      // 1 DEVELOPER. time in the tank, so brightness. too long fogs red.
      r = r * dev;
      g = g * dev;
      b = b * dev;
      if (dev > 1.15) {
        r = r + (dev - 1.15) * 150;
        g = g + (dev - 1.15) * 40;
      }

      // 2 TEMPERATURE. contrast, pushed away from mid grey, plus a
      // colour cast: warm runs magenta, cold runs cyan.
      r = (r - 128) * temp * soft + 128;
      g = (g - 128) * temp * soft + 128;
      b = (b - 128) * temp * soft + 128;
      r = r + (temp - 1.05) * 125;
      b = b - (temp - 1.05) * 125;

      // 3 FIXER AGE. the leak, in patches, and the edges go first.
      let patch = 0.55 + 0.45 * colWave[col] * rowWave[row];
      let lum = (r + g + b) / 3;
      let leak = map(lum, 0, 255, -1, 1);
      let bleed = 135 * age * patch;
      r = r + leak * bleed;
      b = b - leak * bleed;
      if (leak > 0) { g = g - leak * bleed * 0.5; }
      let edge = 0;
      if (col < 70) { edge = (70 - col) / 70; }
      if (col > out.width - 70) { edge = (col - (out.width - 70)) / 70; }
      r = r + edge * age * 175;
      b = b - edge * age * 65;

      // 4 AGITATION. grain, and surge marks banded across the frame.
      let n = random(-grain, grain);
      let surge = bandWave[row] * agit * 1.2;
      r = r + n + surge;
      g = g + n + surge * 0.55;
      b = b + n + surge * 0.25;

      // THE RUIN. only out at the ends of the dials. the emulsion
      // blisters in patches and lifts off the roll in strips.
      if (ruin > 0) {
        let rot = ruin * (0.5 + 0.5 * colWave[col] * rowWave[row]);
        if (rot > 0.5) {
          r = r + 170 * rot;
          g = g - 70 * rot;
          b = b - 100 * rot;
        }
        if (ruin > 0.85 && bandWave[row] > 0.84) {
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
    this.wear = this.wear + 0.2;    // cannot be undone
  }
}


// ===================================================================
// DIAL  _  one chemical
// The whole column is the handle, and the value follows the mouse
// across it, so a single tap on a trackpad works. No dragging needed.
// ===================================================================
class Dial {
  constructor(x, label, lo, hi, start, note) {
    this.x = x;
    this.y = DIAL_Y;
    this.label = label;
    this.lo = lo;
    this.hi = hi;
    this.value = start;
    this.note = note;
    this.r = 42;
  }

  over() {
    if (inside(sheetX(), sheetY(), this.x - 90, this.y - 70, 180, 150) === true) { return true; }
    return false;
  }

  set() {
    this.value = map(sheetX(), this.x - 80, this.x + 80, this.lo, this.hi);
    if (this.value < this.lo) { this.value = this.lo; }
    if (this.value > this.hi) { this.value = this.hi; }
    mixed = true;
    idle = 0;
  }

  danger() {
    let f = map(this.value, this.lo, this.hi, 0, 1);
    if (f < 0.12 || f > 0.88) { return true; }
    return false;
  }

  // 270 degrees of sweep drawn as short straight steps
  sweep(from, to) {
    for (let i = 0; i < 30; i++) {
      let a = map(i, 0, 30, from, to);
      let b = map(i + 1, 0, 30, from, to);
      line(this.x + cos(radians(a)) * this.r, this.y + sin(radians(a)) * this.r,
        this.x + cos(radians(b)) * this.r, this.y + sin(radians(b)) * this.r);
    }
  }

  display(grabbed) {
    let a = map(this.value, this.lo, this.hi, 135, 405);

    noFill();
    stroke(LINE);
    strokeWeight(5);
    this.sweep(135, 405);

    if (this.danger() === true) {
      stroke(RED);
    } else {
      stroke(GRN);
    }
    strokeWeight(6);
    this.sweep(135, a);

    stroke(INK);
    strokeWeight(4);
    line(this.x, this.y, this.x + cos(radians(a)) * (this.r - 6),
      this.y + sin(radians(a)) * (this.r - 6));

    noStroke();
    if (grabbed === true) {
      fill(GRN);
      circle(this.x, this.y, 18);
    } else {
      fill(RED);
      circle(this.x, this.y, 11);
    }

    fill(DIM);
    textAlign(CENTER);
    textSize(15);
    text(this.label, this.x, this.y + 74);

    if (this.danger() === true) {
      fill(RED);
    } else {
      fill(GRN);
    }
    textSize(25);
    text(floor(this.value * 100) / 100, this.x, this.y + 102);
  }
}


// ===================================================================
// RECEIPT  _  built only if someone keeps the picture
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

  build() {
    this.clear();
    for (let i = 0; i < dials.length; i++) {
      this.labels.push(dials[i].label);
      this.values.push("" + (floor(dials[i].value * 100) / 100));
    }
    this.labels.push("RUNS");
    this.values.push("" + neg.runs);
    this.labels.push("LOST");
    this.values.push(floor(neg.wear * 100) + "%");
  }

  display() {
    noStroke();
    textAlign(CENTER);
    for (let i = 0; i < this.labels.length; i++) {
      let cx = 230 + i * 125;
      fill(DIM);
      textSize(12);
      text(this.labels[i], cx, 868);
      fill(GRN);
      textSize(17);
      text(this.values[i], cx, 888);
    }
  }
}


// ===================================================================
// THE PICTURE AREA
// ===================================================================
function drawFrame() {
  noStroke();
  fill(10, 12, 18);
  rect(FX, FY, FW, FH);

  if (stage === "DONE" || stage === "SAVED") {
    image(neg.image, FX, FY, FW, FH);
  } else if (stage === "DEVELOPING") {
    // nothing is shown while it is in the tank. you cannot watch film
    // develop any more than you can watch it being exposed.
    fill(4, 5, 9);
    rect(FX, FY, FW, FH);
  } else if (stage === "EXPOSED") {
    fill(26, 28, 34);
    rect(FX, FY, FW, FH);
    fill(DIM);
    textAlign(CENTER);
    textSize(26);
    text("LATENT", FX + FW / 2, FY + FH / 2 + 8);
  } else if (camReady === true) { drawPreview(); }

  // the wait, over the black
  if (stage === "DEVELOPING") {
    noStroke();
    fill(GRN);
    textAlign(CENTER);
    textSize(22);
    text("DEVELOPING", FX + FW / 2, FY + FH / 2 - 14);

    noFill();
    stroke(LINE);
    strokeWeight(2);
    rect(FX + 165, FY + FH / 2 + 10, 300, 14);
    noStroke();
    fill(GRN);
    rect(FX + 165, FY + FH / 2 + 10, map(timer, 0, WAIT, 0, 300), 14);
  }

  // corner brackets. one loop does all four by flipping the signs.
  stroke(RED);
  strokeWeight(3);
  for (let sx = -1; sx <= 1; sx = sx + 2) {
    for (let sy = -1; sy <= 1; sy = sy + 2) {
      let cx = FX + FW / 2 + sx * FW / 2;
      let cy = FY + FH / 2 + sy * FH / 2;
      line(cx, cy, cx - sx * 24, cy);
      line(cx, cy, cx, cy - sy * 24);
    }
  }
  noStroke();
}

// the camera read one pixel every GRID, turned into a character, with
// the brightness knocked about at random BEFORE it picks. that is what
// leaves a person shaped thing on screen and no face in it.
function drawPreview() {
  cam.loadPixels();
  if (cam.pixels.length < 4) { return; }

  noStroke();
  textAlign(LEFT);
  textSize(GRID);
  fill(5, 9, 34);
  rect(FX, FY, FW, FH);

  for (let y = 0; y < FH; y = y + GRID) {
    for (let x = 0; x < FW; x = x + GRID) {
      let cx = floor(map(x, 0, FW, 0, cam.width));
      let cy = floor(map(y, 0, FH, 0, cam.height));
      let i = (cx + cy * cam.width) * 4;
      let avg = (cam.pixels[i] + cam.pixels[i + 1] + cam.pixels[i + 2]) / 3;

      avg = avg + random(-60, 60);
      if (avg < 0) { avg = 0; }
      if (avg > 255) { avg = 255; }

      let c = floor(map(avg, 0, 255, 0, chars.length - 1));
      if (random(1) < 0.12) {
        c = floor(random(chars.length));
        fill(40, 50, 170, 150);
      } else {
        heat(avg);
      }
      text(chars[c], FX + x, FY + y + GRID);
    }
  }
  textAlign(CENTER);
}

// cold blue, then violet, red, orange, white. map() slides the colour
// along inside whichever band the brightness falls in.
function heat(v) {
  if (v < 64) {
    fill(map(v, 0, 64, 8, 62), map(v, 0, 64, 8, 22), map(v, 0, 64, 48, 158), 215);
  } else if (v < 128) {
    fill(map(v, 64, 128, 62, 205), map(v, 64, 128, 22, 36), map(v, 64, 128, 158, 92), 225);
  } else if (v < 192) {
    fill(map(v, 128, 192, 205, 255), map(v, 128, 192, 36, 142), map(v, 128, 192, 92, 20), 235);
  } else {
    fill(255, map(v, 192, 255, 142, 248), map(v, 192, 255, 20, 198), 245);
  }
}


// ===================================================================
// THE WORDS
// Nobody has developed film, so the piece says what to do out loud.
// ===================================================================
function drawWords() {
  let step = "";
  let under = "";

  if (stage === "STANDBY" && mixed === false) {
    step = "1.  MIX THE CHEMISTRY  _  CLICK THE DIALS BELOW";
    under = "THIS IS NOT THE PICTURE. THE CAMERA SEES MORE THAN YOU DO.";
  }
  if (stage === "STANDBY" && mixed === true) {
    step = "2.  PRESS SHUTTER";
    under = "IT WILL PHOTOGRAPH YOU AND NOT SHOW YOU THE PHOTOGRAPH.";
  }
  if (stage === "EXPOSED") {
    step = "3.  PRESS DEVELOP";
    under = "A PHOTOGRAPH OF YOU EXISTS. NOBODY HAS SEEN IT, INCLUDING YOU.";
  }
  if (stage === "DEVELOPING") {
    step = "IN THE TANK";
    under = "FILM TAKES TIME. THIS IS THE PART A PHONE DELETED.";
  }
  if (stage === "DONE") {
    step = "4.  DEVELOP AGAIN FOR A WORSE ONE, OR KEEP IT";
    under = "DEVELOPED " + neg.runs + "x  _  THE NEGATIVE HAS LOST " + floor(neg.wear * 100) + "%";
  }
  if (stage === "SAVED") {
    step = "SAVED TO YOUR DOWNLOADS  _  PRESS NEW FRAME";
    under = "DEVELOPED " + neg.runs + "x  _  THE NEGATIVE HAS LOST " + floor(neg.wear * 100) + "%";
  }

  noStroke();
  textAlign(CENTER);
  fill(DIM);
  textSize(17);
  text(under, SW / 2, 550);
  fill(GRN);
  textSize(24);
  text(step, SW / 2, 590);
}

function drawDials() {
  // the dial under the mouse, and the one being turned
  let near = -1;
  for (let i = 0; i < dials.length; i++) {
    if (dials[i].over() === true) { near = i; }
  }
  if (mouseIsPressed === true && held >= 0) {
    dials[held].set();
  } else {
    held = -1;
  }

  // the hint. a filled box in white on red so it cannot be missed.
  let show = near;
  if (held >= 0) { show = held; }
  if (show >= 0) {
    let msg = dials[show].label + ":  " + dials[show].note;
    if (dials[show].danger() === true) { msg = "TOO FAR  _  THIS WILL RUIN THE FILM"; }
    noStroke();
    fill(RED);
    rect(SW / 2 - 290, 614, 580, 36);
    fill(INK);
    textAlign(CENTER);
    textSize(19);
    text(msg, SW / 2, 639);
  } else {
    noStroke();
    fill(LINE);
    textAlign(CENTER);
    textSize(17);
    text("CLICK ANYWHERE ON A DIAL TO TURN IT", SW / 2, 639);
  }

  for (let i = 0; i < dials.length; i++) {
    dials[i].display(i === held);
  }
}

function drawButtons() {
  drawButton(0, "SHUTTER", stage === "STANDBY");
  drawButton(1, "DEVELOP", stage === "EXPOSED" || stage === "DONE");
  drawButton(2, "KEEP IT", stage === "DONE");
  drawButton(3, "NEW FRAME", stage !== "STANDBY");
}

function btnX(i) {
  return 196 + (BTN_W + 16) * i;
}

function drawButton(i, label, on) {
  let x = btnX(i);
  noFill();
  if (on === true) {
    stroke(RED);
    strokeWeight(2.4);
  } else {
    stroke(LINE);
    strokeWeight(1.2);
  }
  rect(x, BTN_Y, BTN_W, BTN_H);
  noStroke();
  if (on === true) {
    fill(RED);
  } else {
    fill(LINE);
  }
  textAlign(CENTER);
  textSize(18);
  text(label, x + BTN_W / 2, BTN_Y + 34);
}

function drawScanlines() {
  stroke(0, 0, 0, 62);
  strokeWeight(1);
  for (let y = oy + 14 * fit; y < oy + 888 * fit; y = y + 3) {
    line(ox + 120 * fit, y, ox + 1080 * fit, y);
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

  for (let i = 0; i < dials.length; i++) {
    if (dials[i].over() === true) {
      held = i;
      dials[i].set();
    }
  }

  if (inside(mx, my, btnX(0), BTN_Y, BTN_W, BTN_H) === true && stage === "STANDBY") { flash = 3; }
  if (inside(mx, my, btnX(1), BTN_Y, BTN_W, BTN_H) === true) {
    if (stage === "EXPOSED" || stage === "DONE") {
      if (neg.loaded === true) {
        neg.develop(dials[0].value, dials[1].value, dials[2].value, dials[3].value);
        stage = "DEVELOPING";
        timer = 0;
      }
    }
  }
  if (inside(mx, my, btnX(2), BTN_Y, BTN_W, BTN_H) === true && stage === "DONE") {
    receipt.build();
    stage = "SAVED";
    save(neg.image, "processing-fee-" + floor(random(10000)) + ".png");
  }
  if (inside(mx, my, btnX(3), BTN_Y, BTN_W, BTN_H) === true && stage !== "STANDBY") { reset(); }
}

function keyPressed() {
  idle = 0;
  if (key === "r" || key === "R") { reset(); }
}

// the mouse in sheet coordinates, undoing the translate and the scale
function sheetX() {
  return (mouseX - ox) / fit;
}

function sheetY() {
  return (mouseY - oy) / fit;
}

function inside(px, py, x, y, w, h) {
  if (px > x && px < x + w && py > y && py < y + h) { return true; }
  return false;
}

function reset() {
  stage = "STANDBY";
  neg = new Negative();
  receipt.clear();
  held = -1;
  timer = 0;
  idle = 0;
}
