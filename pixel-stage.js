/*
 * 픽셀 무대: 결과 화면 미리 듣기 동안 캐릭터가 춤추는 장면을 그린다. (이미지 파일 없이 코드로)
 *  - 캔버스는 160×120 "픽셀"이고, CSS로 크게 늘려서 보여 준다. (image-rendering: pixelated)
 *  - 캐릭터는 동그라미·사각형을 픽셀 단위로 찍어서 만든다. (머리, 머리카락, 눈, 볼, 옷, 팔다리, 모자)
 *    자세(서 있기·웅크림·공중·만세)와 표정(기본·웃는 눈·눈 깜빡)을 값으로 바꿔 가며 그린다.
 *  - 분위기(테마)마다 배경·모자·소품·떨어지는 것(색종이/눈)·춤 방식만 바꾼다.
 *
 * 사용법
 *   PixelStage.mount(canvasElement)
 *   PixelStage.setTheme("birthday" | "xmas")
 *   PixelStage.setPlaying(true | false)   // 오디오 재생·멈춤에 맞춰 호출
 */
(function () {
let canvas = null, ctx = null;
// 장면 크기: 기본 160×120. 화면 모양에 맞춰 fit()이 바꾼다. (세로로 긴 휴대폰이면 160×346 같은 식)
let W = 160, H = 120;
let GROUND = 100; // 바닥 높이 = 아래에서 20픽셀

const C = {
  out: "#3a2a20",     // 외곽선
  skin: "#f6cfa8",
  cheek: "#ef9a8c",
  hair: "#4a2f22",
  sweater: "#8a6a52",
  stripe: "#d6962a",
  scarf: "#3f7a4a",
  pants: "#4b3a2f",
  shoe: "#2a1e17",
  white: "#fffaf0",
  rust: "#b5482f",
  mustard: "#d6962a",
  pink: "#e58fa6",
  sky: "#7fb3d5",
  green: "#3f7a4a",
  tongue: "#d0605a",
};

// ---------- 픽셀 그리기 도구 ----------
function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
function px(x, y, color) { rect(x, y, 1, 1, color); }
const rowHalf = (rx, ry, dy) => Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / ((ry + 0.5) ** 2))));
function ellipse(cx, cy, rx, ry, color) {
  for (let dy = -ry; dy <= ry; dy++) {
    const h = rowHalf(rx, ry, dy);
    rect(cx - h, cy + dy, h * 2 + 1, 1, color);
  }
}
// 외곽선 있는 사각형 (모서리 1픽셀 깎기)
function box(x, y, w, h, color) {
  rect(x + 1, y - 1, w - 2, h + 2, C.out);
  rect(x - 1, y + 1, w + 2, h - 2, C.out);
  rect(x, y, w, h, color);
  if (w > 2 && h > 2) { px(x, y, C.out); px(x + w - 1, y, C.out); }
}
// 글자 지도 그림 (음표·하트처럼 작은 것)
function sprite(rows, x, y, colors) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch !== ".") px(x + i, y + j, colors[ch]);
  }));
}

// ---------- 캐릭터 ----------
/*
 * cx: 몸 가운데 x, ground: 발바닥 y
 * o.pose: "stand" | "crouch" | "air" | "up"   (up = 서서 만세)
 * o.eyes: "open" | "happy" | "blink"
 * o.mouth: "smile" | "open"
 * o.hat: "party" | "santa", o.tilt: -1 | 1 (모자 끝 흔들림)
 */
function drawKid(cx, ground, o) {
  const crouch = o.pose === "crouch", air = o.pose === "air";
  const armsUp = air || o.pose === "up";
  const legH = crouch ? 2 : air ? 3 : 5;
  const bodyH = crouch ? 11 : 13;
  const legGap = air ? 1 : 2;

  // 신발과 다리
  const shoeY = ground - 3;
  const lx = cx - legGap - 4, rx = cx + legGap;
  rect(lx, shoeY - legH, 4, legH, C.pants);
  rect(rx, shoeY - legH, 4, legH, C.pants);
  box(lx - 1, shoeY, 5, 3, C.shoe);
  box(rx, shoeY, 5, 3, C.shoe);

  // 몸통 (웅크리면 조금 넓게)
  const bw = crouch ? 20 : 18;
  const bodyTop = shoeY - legH - bodyH;
  const bx = cx - bw / 2;

  // 팔 (몸 뒤에 먼저)
  const arm = (side) => {
    const sx = side < 0 ? bx - 3 : bx + bw;
    if (armsUp) {
      box(sx, bodyTop - 7, 3, 10, C.sweater);
      box(sx, bodyTop - 10, 3, 3, C.skin);
    } else if (crouch) {
      const ox = side < 0 ? sx - 2 : sx + 2;
      box(ox, bodyTop + 3, 3, 6, C.sweater);
      box(ox, bodyTop + 9, 3, 3, C.skin);
    } else {
      box(sx, bodyTop + 2, 3, 8, C.sweater);
      box(sx, bodyTop + 10, 3, 3, C.skin);
    }
  };
  arm(-1); arm(1);

  box(bx, bodyTop, bw, bodyH, C.sweater);
  rect(bx, bodyTop + 6, bw, 2, C.stripe);
  rect(bx, bodyTop + 10, bw, 1, C.stripe);
  // 목도리
  rect(bx + 1, bodyTop, bw - 2, 3, C.scarf);
  rect(cx + 3, bodyTop + 3, 3, 4, C.scarf);
  px(cx + 3, bodyTop + 7, C.scarf); px(cx + 5, bodyTop + 7, C.scarf);

  // 머리
  const hx = cx, hy = bodyTop - 8;
  ellipse(hx, hy, 11, 10, C.out);
  ellipse(hx, hy, 10, 9, C.skin);
  // 머리카락: 위쪽은 꽉, 앞머리는 들쭉날쭉, 옆머리는 양옆 2칸
  for (let dy = -9; dy <= 1; dy++) {
    const h = rowHalf(10, 9, dy);
    if (dy <= -4) rect(hx - h, hy + dy, h * 2 + 1, 1, C.hair);
    else if (dy === -3) {
      for (let x = hx - h; x <= hx + h; x++) if ((x - hx + 20) % 5 !== 2) px(x, hy + dy, C.hair);
    } else {
      rect(hx - h, hy + dy, 2, 1, C.hair);
      rect(hx + h - 1, hy + dy, 2, 1, C.hair);
    }
  }

  // 눈
  const eye = (ex) => {
    const ey = hy + 1;
    if (o.eyes === "happy") {           // ^^
      px(ex - 1, ey + 1, C.out); px(ex, ey, C.out); px(ex + 1, ey + 1, C.out);
    } else if (o.eyes === "blink") {    // 감은 눈
      rect(ex - 1, ey + 1, 3, 1, C.out);
    } else {                             // 반짝이는 동그란 눈
      rect(ex - 1, ey - 1, 2, 3, C.out);
      px(ex - 1, ey - 1, C.white);
    }
  };
  eye(hx - 4); eye(hx + 5);

  // 볼
  rect(hx - 9, hy + 3, 3, 2, C.cheek);
  rect(hx + 7, hy + 3, 3, 2, C.cheek);

  // 입
  if (o.mouth === "open") {
    rect(hx, hy + 4, 3, 2, C.out);
    px(hx + 1, hy + 5, C.tongue);
  } else {
    px(hx, hy + 4, C.out); px(hx + 1, hy + 5, C.out); px(hx + 2, hy + 4, C.out);
  }

  // 모자
  if (o.hat === "party") drawPartyHat(hx, hy - 8, o.tilt);
  else drawSantaHat(hx, hy - 9, o.tilt);
}

function drawPartyHat(cx, baseY, tilt) {
  const HGT = 14;
  for (let r = 0; r < HGT; r++) {
    const y = baseY - r;
    const half = Math.round(6.5 * (1 - r / HGT));
    const c = Math.round(cx + 1 + tilt * 3 * (r / HGT));
    rect(c - half - 1, y, 1, 1, C.out);
    rect(c + half + 1, y, 1, 1, C.out);
    for (let x = c - half; x <= c + half; x++) px(x, y, (x + r) % 6 < 3 ? C.pink : C.mustard);
  }
  rect(cx - 6, baseY + 1, 15, 1, C.out); // 고무줄 자리
  const tx = Math.round(cx + 1 + tilt * 3), ty = baseY - HGT - 1;
  ellipse(tx, ty, 3, 3, C.out);
  ellipse(tx, ty, 2, 2, C.white);
}

function drawSantaHat(cx, baseY, tilt) {
  for (let r = 0; r < 12; r++) {
    const y = baseY - 2 - r;
    const half = Math.round(9 * (1 - r / 12));
    const shift = Math.round(((r / 12) ** 2) * (7 + tilt * 2));
    rect(cx + shift - half - 1, y, half * 2 + 3, 1, C.out);
    rect(cx + shift - half, y, half * 2 + 1, 1, C.rust);
  }
  const tipX = cx + 7 + tilt * 2 + 1, tipY = baseY - 14;
  ellipse(tipX, tipY, 3, 3, C.out);
  ellipse(tipX, tipY, 2, 2, C.white);
  rect(cx - 11, baseY - 2, 23, 5, C.out);
  rect(cx - 10, baseY - 1, 21, 3, C.white);
}

// ---------- 떠오르는 것 ----------
const NOTE = [
  "...YYY.",
  "...Y.YY",
  "...Y..Y",
  "...Y...",
  "...Y...",
  "YYYY...",
  "YYYY...",
  ".YY....",
];
const HEART = [
  ".NN.NN.",
  "NWNNNNN",
  "NNNNNNN",
  "NNNNNNN",
  ".NNNNN.",
  "..NNN..",
  "...N...",
];
const FLOAT_COLORS = { Y: C.mustard, N: C.pink, W: C.white };

// ---------- 테마: 생일 ----------
const CAKE_X = 14;                 // 케이크 왼쪽
let TABLE_Y = GROUND - 16;         // 탁자 윗면
const BALLOONS = [
  { fx: 0.39, y: 30, c: C.rust, phase: 0 },     // fx: 가로 위치(장면 폭 대비)
  { fx: 0.46, y: 22, c: C.mustard, phase: 1.7 },
  { fx: 0.89, y: 34, c: C.sky, phase: 3.1 },
];
const confetti = [];
const CONFETTI_COLORS = [C.rust, C.mustard, C.sky, C.pink, C.green, C.white];

const birthday = {
  aria: "고깔모자를 쓴 픽셀 캐릭터가 생일 케이크와 풍선 옆에서 노래에 맞춰 폴짝폴짝 뛰어요",
  hat: "party",
  dance: "jump",
  floaters: [HEART, NOTE],

  background(t, playing) {
    // 벽지: 크림·분홍 줄무늬에 작은 점
    for (let x = 0; x < W; x += 16) {
      rect(x, 0, 8, GROUND, "#f7e6d6");
      rect(x + 8, 0, 8, GROUND, "#f2dac8");
    }
    for (let y = 14; y < GROUND - 4; y += 12) {
      for (let x = 3; x < W; x += 16) px(x + ((y / 12) % 2 ? 8 : 0), y, "#e9c9b3");
    }
    // 가랜드
    const sag = (x) => 8 + Math.round(Math.sin((x / W) * Math.PI) * 6);
    for (let x = 0; x < W; x++) px(x, sag(x), C.out);
    const flagColors = [C.rust, C.mustard, C.green, C.sky, C.pink];
    const wave = playing ? Math.floor(t / 400) % 2 : 0;
    for (let i = 0, x = 4; x < W - 8; x += 15, i++) {
      const y = sag(x + 5) + 1;
      const col = flagColors[i % flagColors.length];
      for (let r = 0; r < 7; r++) {
        const half = Math.round(4.5 * (1 - r / 7));
        const sx = r > 3 ? (i % 2 ? wave : -wave) : 0; // 아래 끝만 살랑
        rect(x + 5 - half - 1 + sx, y + r, 1, 1, C.out);
        rect(x + 5 + half + 1 + sx, y + r, 1, 1, C.out);
        rect(x + 5 - half + sx, y + r, half * 2 + 1, 1, col);
      }
      px(x + 5 + (i % 2 ? wave : -wave), y + 7, C.out);
    }
    // 나무 바닥
    rect(0, GROUND, W, H - GROUND, "#a8754b");
    rect(0, GROUND, W, 1, "#7a5236");
    for (let y = GROUND + 5, k = 0; y < H; y += 5, k++) {
      rect(0, y, W, 1, "#946640");
      for (let x = (k * 23) % 40; x < W; x += 40) rect(x, y - 4, 1, 4, "#946640");
    }
  },

  props(t, playing) {
    // 풍선
    BALLOONS.forEach((b) => {
      b.x = Math.round(b.fx * W);
      const y = Math.round(b.y + Math.sin(t / 600 + b.phase) * (playing ? 4 : 2));
      for (let k = 0; k < 22; k++) px(b.x + Math.round(Math.sin(k / 3 + t / 500 + b.phase)), y + 7 + k, "#8a6a52");
      ellipse(b.x, y, 6, 7, C.out);
      ellipse(b.x, y, 5, 6, b.c);
      rect(b.x - 3, y - 3, 2, 3, "rgba(255,255,255,.7)");
      rect(b.x - 1, y + 7, 3, 2, b.c);
    });

    // 탁자
    box(CAKE_X - 6, TABLE_Y, 42, 3, "#6e5848");
    rect(CAKE_X - 3, TABLE_Y + 3, 3, GROUND - TABLE_Y - 3, "#5a4636");
    rect(CAKE_X + 30, TABLE_Y + 3, 3, GROUND - TABLE_Y - 3, "#5a4636");

    // 접시와 케이크
    rect(CAKE_X - 3, TABLE_Y - 2, 36, 2, C.white);
    rect(CAKE_X - 3, TABLE_Y - 1, 36, 1, "#e0d2b8");
    const cx0 = CAKE_X, cw = 30;
    box(cx0, TABLE_Y - 11, cw, 9, "#a0663d");               // 아래층 빵
    rect(cx0, TABLE_Y - 8, cw, 2, "#f7e7c6");               // 크림 띠
    box(cx0 + 3, TABLE_Y - 19, cw - 6, 8, "#a0663d");       // 위층 빵
    rect(cx0 + 3, TABLE_Y - 19, cw - 6, 3, "#fff3dc");      // 위 크림
    for (let x = cx0 + 4; x < cx0 + cw - 4; x += 4) rect(x, TABLE_Y - 16, 2, 1 + ((x / 4) % 2), "#fff3dc"); // 흘러내린 크림
    for (let x = cx0 + 2; x < cx0 + cw - 2; x += 5) { px(x, TABLE_Y - 11, C.white); px(x + 1, TABLE_Y - 11, C.white); }
    // 딸기
    [cx0 + 6, cx0 + 14, cx0 + 22].forEach((x) => {
      rect(x, TABLE_Y - 22, 3, 3, C.rust); px(x + 1, TABLE_Y - 23, C.green); px(x, TABLE_Y - 21, "#e8857a");
    });
    // 초와 불꽃
    const speed = playing ? 110 : 280;
    [cx0 + 9, cx0 + 13, cx0 + 17, cx0 + 21].forEach((x, i) => {
      const col = [C.sky, C.pink, C.mustard, C.sky][i];
      rect(x, TABLE_Y - 27, 2, 8, col);
      px(x, TABLE_Y - 25, C.white); px(x + 1, TABLE_Y - 22, C.white);
      const f = (Math.floor(t / speed) + i) % 3;
      const fh = f === 0 ? 3 : 4;
      rect(x, TABLE_Y - 27 - fh, 2, fh, "#f08a3c");
      rect(x, TABLE_Y - 28 - (f === 2 ? 1 : 0), 1 + (f === 1 ? 1 : 0), 2, "#ffd76a");
      if (playing) px(x + (f === 1 ? 2 : -1), TABLE_Y - 30, "rgba(255,215,106,.6)");
    });
  },

  particles(dt, t, playing) {
    if (playing && confetti.length < 90 && Math.random() < dt / 25) {
      confetti.push({
        x: Math.random() * W, y: -2, v: 0.02 + Math.random() * 0.025,
        c: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)], spin: Math.random() * 6,
      });
    }
    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.y += p.v * dt;
      if (p.y > GROUND + 2) { confetti.splice(i, 1); continue; }
      const x = p.x + Math.sin(t / 300 + p.spin) * 3;
      const f = Math.floor(t / 120 + p.spin) % 3; // 빙글빙글: 가로 → 점 → 세로
      if (f === 0) rect(x, p.y, 3, 2, p.c);
      else if (f === 1) rect(x + 1, p.y, 1, 2, p.c);
      else rect(x, p.y, 2, 3, p.c);
    }
  },
};

// ---------- 테마: 크리스마스 (배경은 80×60으로 그리고 2배로 키워 씀) ----------
let XG = 50, XW = 80; // 절반 크기 기준 바닥, 폭
const TREE_X = 14;
let TREE_TOP = 22;
const treeLights = [];
function buildTree() {
  TREE_TOP = XG - 28;
  treeLights.length = 0;
  for (let row = 3; row < 26; row += 4) {
    const half = Math.floor(row / 2);
    for (let dx = -half + 1; dx < half; dx += 3) treeLights.push({ x: TREE_X + dx, y: TREE_TOP + row });
  }
}
buildTree();
const flakes = Array.from({ length: 70 }, () => ({
  x: Math.random() * XW, y: Math.random() * XG, v: 0.006 + Math.random() * 0.01, drift: Math.random() * 6,
}));
const lowres = (fn) => { ctx.save(); ctx.scale(2, 2); fn(); ctx.restore(); };

const xmas = {
  aria: "산타 모자를 쓴 픽셀 캐릭터가 눈 오는 밤 트리 옆에서 노래에 맞춰 춤춰요",
  hat: "santa",
  dance: "sway",
  floaters: [NOTE],

  background() {
    lowres(() => {
      ["#2a2238", "#30283f", "#372e47", "#3e344f"].forEach((c, i) => rect(0, (XG / 4) * i, XW, XG / 4 + 1, c));
      const mx = XW - 16; rect(mx, 6, 5, 5, "#f4ead8"); rect(mx - 1, 7, 7, 3, "#f4ead8"); rect(mx + 2, 6, 3, 3, "#2a2238");
      rect(0, XG, XW, Math.ceil((H - GROUND) / 2), "#fbf6ea");
      for (let x = 0; x < XW; x += 6) rect(x + 2, XG + 3, 2, 1, "#e0d2b8");
    });
  },

  props(t, playing) {
    lowres(() => {
      for (let row = 0; row < 26; row++) {
        const half = Math.floor(row / 2) + (row % 8 === 7 ? -2 : 0);
        rect(TREE_X - half, TREE_TOP + row, half * 2 + 1, 1, "#2f5e3a");
      }
      rect(TREE_X - 1, TREE_TOP + 26, 3, 2, "#6e5848");
      rect(TREE_X, TREE_TOP - 3, 1, 3, C.mustard); rect(TREE_X - 1, TREE_TOP - 2, 3, 1, C.mustard);
      const palette = [C.mustard, C.rust, C.white, C.sky];
      const step = playing ? Math.floor(t / 250) : 0;
      treeLights.forEach((p, i) => px(p.x, p.y, palette[(i + step) % palette.length]));
    });
  },

  particles(dt, t) {
    lowres(() => {
      flakes.forEach((f) => {
        f.y += f.v * dt;
        if (f.y > XG) { f.y = -1; f.x = Math.random() * XW; }
        px(f.x + Math.sin(t / 900 + f.drift) * 1.5, f.y, "#fbf6ea");
      });
    });
  },
};

const THEMES = { birthday, xmas };
let theme = birthday;

// ---------- 음표·하트 ----------
const floaters = [];
let lastFloatAt = 0;
function drawFloaters(dt, t, playing) {
  if (playing && t - lastFloatAt > 650) {
    lastFloatAt = t;
    const kinds = theme.floaters;
    floaters.push({ x: CHAR_CX - 12 + Math.random() * 24, y: GROUND - 60, life: 1, sprite: kinds[Math.floor(Math.random() * kinds.length)] });
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const n = floaters[i];
    n.y -= 0.022 * dt;
    n.life -= 0.0006 * dt;
    if (n.life <= 0) { floaters.splice(i, 1); continue; }
    ctx.globalAlpha = Math.max(0, n.life);
    sprite(n.sprite, Math.round(n.x + Math.sin(n.y / 5) * 2), Math.round(n.y), FLOAT_COLORS);
    ctx.globalAlpha = 1;
  }
}

// ---------- 춤 ----------
let charFrac = 0.675;  // 캐릭터 가로 위치(장면 폭 대비)
let CHAR_CX = 108;

function shadow(cx, w) {
  rect(cx - Math.round(w / 2), GROUND, w, 2, "rgba(58, 42, 32, .18)");
}

function drawCharacter(t, playing) {
  const blink = t % 3200 < 130; // 가끔 눈 깜빡
  if (!playing) {
    shadow(CHAR_CX, 22);
    return drawKid(CHAR_CX, GROUND, { pose: "stand", eyes: blink ? "blink" : "open", mouth: "smile", hat: theme.hat, tilt: 0 });
  }
  if (theme.dance === "jump") return drawJump(t);

  // 크리스마스: 박자마다 만세 ↔ 웅크리며 내리기
  const beat = Math.floor(t / 400);
  const up = beat % 2 === 1;
  shadow(CHAR_CX, 22);
  drawKid(CHAR_CX, GROUND, {
    pose: up ? "up" : "crouch", eyes: blink ? "blink" : "open", mouth: "open", hat: theme.hat, tilt: Math.floor(t / 200) % 2 ? -1 : 1,
  });
}

/*
 * 쩜프쩜프: 1박자(0.4초)에 한 번 뛴다.
 *  웅크림(0~15%) → 공중(15~85%, 포물선으로 최대 14픽셀) → 착지 웅크림(85~100%)
 *  뛸 때마다 좌우로 2픽셀씩 번갈아 옮겨 가서 통통 튀는 느낌을 낸다.
 */
function drawJump(t) {
  const BEAT = 400;
  const n = Math.floor(t / BEAT);
  const p = (t % BEAT) / BEAT;
  const cx = CHAR_CX + (n % 2 ? 2 : -2);
  const air = p > 0.15 && p < 0.85;
  const h = air ? Math.round(Math.sin(((p - 0.15) / 0.7) * Math.PI) * 14) : 0;

  shadow(cx, Math.max(8, 24 - h));
  drawKid(cx, GROUND - h, {
    pose: air ? "air" : "crouch", eyes: "happy", mouth: air ? "open" : "smile", hat: theme.hat, tilt: n % 2 ? -1 : 1,
  });
  if (!air && p >= 0.85) { // 착지 먼지
    rect(cx - 14, GROUND - 2, 2, 2, "#d9b48f");
    rect(cx + 13, GROUND - 2, 2, 2, "#d9b48f");
    px(cx - 16, GROUND - 4, "#d9b48f");
    px(cx + 16, GROUND - 4, "#d9b48f");
  }
}

// ---------- 화면 모양에 맞추기 ----------
// 캔버스가 화면에 보이는 비율대로 장면 크기를 정한다. 픽셀 하나의 크기는 그대로 두고 장면을 넓히거나 높인다.
function fit() {
  if (!canvas) return;
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (!cw || !ch) return;
  const even = (n) => Math.round(n / 2) * 2;
  if (ch / cw >= 0.75) { W = 160; H = Math.min(480, Math.max(120, even((160 * ch) / cw))); }
  else { H = 120; W = Math.min(400, Math.max(160, even((120 * cw) / ch))); }
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  GROUND = H - 20;
  TABLE_Y = GROUND - 16;
  XG = GROUND / 2;
  XW = Math.ceil(W / 2);
  buildTree();
  CHAR_CX = Math.round(charFrac * W);
}

// ---------- 바깥에서 쓰는 부분 ----------
let playing = false;
let running = false;
let prev = 0;

function frame(now) {
  if (!canvas || !canvas.isConnected) { running = false; return; }
  const dt = Math.min(50, now - prev);
  prev = now;
  theme.background(now, playing);
  theme.props(now, playing);
  drawCharacter(now, playing);
  theme.particles(dt, now, playing);
  drawFloaters(dt, now, playing);
  requestAnimationFrame(frame);
}

window.PixelStage = {
  mount(el) {
    canvas = el;
    ctx = el.getContext("2d");
    fit();
    window.addEventListener("resize", fit);
    if (!running) { running = true; prev = performance.now(); requestAnimationFrame(frame); }
  },
  setTheme(key) {
    theme = THEMES[key] || birthday;
    floaters.length = 0; confetti.length = 0;
    if (canvas) canvas.setAttribute("aria-label", theme.aria);
  },
  setPlaying(v) { playing = !!v; },
  fit,  // 캔버스가 보이게 된 뒤(크기가 정해진 뒤) 다시 맞추기
  setCharX(frac) { charFrac = frac; CHAR_CX = Math.round(charFrac * W); },  // 캐릭터 가로 위치(0~1)
  themeFor(iso) { return iso && iso.slice(5, 7) === "12" ? "xmas" : "birthday"; }, // 12월이면 크리스마스
};
})();
