import Phaser from 'phaser';

const C = {
  forest: 0x193b27, forestDeep: 0x142f20, moss: 0x315b35, leaf: 0x477247,
  bark: 0x563d2d, rock: 0x65705a, gold: 0xc9b77e, cream: 0xefe1bc,
  wool: 0xf3ead1, skin: 0xd49d72, wolf: 0x785044, wolfDark: 0x41343a,
  yellow: 0xffdf38, purple: 0xb45cff, blue: 0x63c7ff, red: 0xff4545,
  white: 0xffffff, panel: 0x0b1c14, text: 0xf4e9c8, muted: 0xb9c9aa,
};

export class ConceptArtScene extends Phaser.Scene {
  constructor() { super('ConceptArtScene'); }

  create() {
    this.art = this.add.graphics();
    this.drawBoard();
  }

  label(x, y, text, size, color = '#f4e9c8', style = '600') {
    return this.add.text(x, y, text, {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif',
      fontSize: `${size}px`, color, fontStyle: style,
    });
  }

  drawBoard() {
    const g = this.art;
    g.fillStyle(0x0b1711, 1).fillRect(0, 0, 1440, 960);
    this.label(40, 26, '角鳴秘林', 32, '#f2d99b', '700');
    this.label(230, 37, '奇幻森林 · 分波生存 · 卡通插畫視覺樣板', 17, '#b8c7a7');
    this.label(1120, 40, 'ART DIRECTION  /  01', 13, '#8fa58b', '700');

    this.drawGameplayPanel(g, 36, 88, 936, 624);
    this.drawCharacterPanel(g, 996, 88, 408, 624);
    this.drawPalettePanel(g, 36, 736, 1368, 188);
  }

  panel(g, x, y, w, h, fill = C.panel) {
    g.fillStyle(fill, 0.96).fillRoundedRect(x, y, w, h, 16);
    g.lineStyle(1.5, C.gold, 0.55).strokeRoundedRect(x, y, w, h, 16);
  }

  drawGameplayPanel(g, x, y, w, h) {
    this.panel(g, x, y, w, h, 0x10281b);
    const gx = x + 10; const gy = y + 10; const gw = w - 20; const gh = h - 20;
    g.fillStyle(C.forest, 1).fillRoundedRect(gx, gy, gw, gh, 12);

    for (let i = 0; i < 95; i += 1) {
      const px = gx + 16 + ((i * 137) % (gw - 32));
      const py = gy + 72 + ((i * 83) % (gh - 98));
      const r = 8 + ((i * 17) % 18);
      g.fillStyle(i % 4 === 0 ? C.moss : C.leaf, i % 3 === 0 ? 0.20 : 0.13).fillCircle(px, py, r);
    }
    for (let i = 0; i < 74; i += 1) {
      const px = gx + 20 + ((i * 179) % (gw - 40));
      const py = gy + 84 + ((i * 113) % (gh - 112));
      g.fillStyle(i % 2 ? 0x8da767 : 0xb2b879, 0.58).fillEllipse(px, py, 7, 3);
    }

    this.drawTree(g, gx + 150, gy + 245, 0.93);
    this.drawTree(g, gx + 790, gy + 325, 0.72);
    this.drawRock(g, gx + 735, gy + 490, 0.9);
    this.drawRock(g, gx + 280, gy + 475, 0.66);

    // XP bar and compact survival HUD.
    g.fillStyle(0x263a2d, 1).fillRoundedRect(gx + 18, gy + 16, gw - 36, 13, 6);
    g.fillStyle(C.blue, 1).fillRoundedRect(gx + 18, gy + 16, (gw - 36) * 0.64, 13, 6);
    this.label(gx + gw / 2 - 70, gy + 14, 'Lv. 8   XP 21 / 32', 13, '#f2f6ff', '700');

    g.fillStyle(C.panel, 0.91).fillRoundedRect(gx + 18, gy + 43, 230, 80, 10);
    g.lineStyle(1, C.gold, 0.34).strokeRoundedRect(gx + 18, gy + 43, 230, 80, 10);
    this.label(gx + 32, gy + 51, '生命  76 / 100', 16, '#f6e8c7', '700');
    g.fillStyle(0x263a2d, 1).fillRoundedRect(gx + 32, gy + 78, 195, 9, 4);
    g.fillStyle(0xe78562, 1).fillRoundedRect(gx + 32, gy + 78, 148, 9, 4);
    this.label(gx + 32, gy + 94, '防禦 12%   回復 2 / 秒', 12, '#b9c9aa');

    g.fillStyle(C.panel, 0.91).fillRoundedRect(gx + gw - 124, gy + 43, 106, 72, 10);
    this.label(gx + gw - 102, gy + 48, '第 6 波', 14, '#c9d8b3', '700');
    this.label(gx + gw - 96, gy + 70, '00:18', 25, '#f2d99b', '700');

    // Boss bar appears beneath the top HUD.
    this.label(gx + gw / 2 - 68, gy + 52, '狼人小首領', 14, '#f4d7ad', '700');
    g.fillStyle(0x2d211d, 1).fillRoundedRect(gx + gw / 2 - 92, gy + 73, 184, 9, 4);
    g.fillStyle(0xc8614e, 1).fillRoundedRect(gx + gw / 2 - 92, gy + 73, 128, 9, 4);

    this.drawCrescent(g, gx + 365, gy + 327, 64, C.red, -0.05, 0.68);
    this.drawCrescent(g, gx + 456, gy + 322, 68, C.white, 0.26, 0.9);
    this.drawWolf(g, gx + 363, gy + 310, 'warrior', 0.92);
    this.drawWolf(g, gx + 645, gy + 228, 'archer', 0.88);
    this.drawWolf(g, gx + 674, gy + 439, 'spear', 0.9);
    this.drawHero(g, gx + 490, gy + 375, 1.02);

    // A small projectile trail and collectible keep the gameplay palette visible.
    this.drawProjectile(g, gx + 541, gy + 365, C.yellow);
    this.drawProjectile(g, gx + 568, gy + 354, C.purple);
    g.fillStyle(C.blue, 0.24).fillCircle(gx + 544, gy + 415, 15);
    g.fillStyle(C.blue, 1).fillCircle(gx + 544, gy + 415, 6);
    g.fillStyle(0xdff8ff, 1).fillCircle(gx + 542, gy + 413, 2);

    g.fillStyle(C.panel, 0.92).fillRoundedRect(gx + 18, gy + gh - 57, 310, 38, 9);
    this.label(gx + 31, gy + gh - 48, '擊殺 24    ·    森林精華 7.5', 14, '#d2e0bc');
    this.label(gx + gw - 290, gy + gh - 48, 'SPACE   360° 環形掃射', 14, '#f2d99b', '700');
  }

  drawTree(g, x, y, scale = 1) {
    g.fillStyle(0x101b14, 0.3).fillEllipse(x + 4 * scale, y + 34 * scale, 68 * scale, 22 * scale);
    g.fillStyle(C.bark, 1).fillRoundedRect(x - 8 * scale, y + 2 * scale, 16 * scale, 46 * scale, 5 * scale);
    g.fillStyle(0x20472d, 1).fillCircle(x, y - 15 * scale, 38 * scale);
    g.fillStyle(0x315b35, 1).fillCircle(x - 20 * scale, y - 9 * scale, 25 * scale);
    g.fillStyle(0x477247, 0.95).fillCircle(x + 19 * scale, y - 7 * scale, 24 * scale);
    g.fillStyle(0x83a864, 0.38).fillCircle(x - 8 * scale, y - 27 * scale, 10 * scale);
  }

  drawRock(g, x, y, scale = 1) {
    g.fillStyle(0x101b14, 0.3).fillEllipse(x + 2, y + 11 * scale, 62 * scale, 20 * scale);
    g.fillStyle(C.rock, 1).fillEllipse(x, y, 56 * scale, 41 * scale);
    g.fillStyle(0x879071, 0.82).fillEllipse(x - 8 * scale, y - 7 * scale, 23 * scale, 11 * scale);
    g.lineStyle(2, 0x37483c, 0.8).strokeEllipse(x + 2, y + 1, 42 * scale, 28 * scale);
  }

  drawHero(g, x, y, s = 1) {
    g.fillStyle(0x102119, 0.32).fillEllipse(x, y + 24 * s, 55 * s, 20 * s);
    const wool = [[-17,-8],[-10,-20],[5,-20],[19,-9],[20,7],[8,17],[-9,17],[-20,6]];
    for (const [dx, dy] of wool) g.fillStyle(C.wool, 1).fillCircle(x + dx * s, y + dy * s, 12 * s);
    g.fillStyle(C.cream, 1).fillEllipse(x, y + 3 * s, 39 * s, 43 * s);
    g.fillStyle(C.skin, 1).fillEllipse(x + 4 * s, y + 4 * s, 20 * s, 25 * s);
    g.fillStyle(0xc79369, 1)
      .fillTriangle(x - 12*s, y - 12*s, x - 31*s, y - 20*s, x - 20*s, y + s)
      .fillTriangle(x + 12*s, y - 12*s, x + 30*s, y - 20*s, x + 21*s, y + s);
    g.lineStyle(5*s, 0x987248, 1).beginPath()
      .moveTo(x - 12*s, y - 19*s).lineTo(x - 20*s, y - 30*s).lineTo(x - 18*s, y - 39*s)
      .moveTo(x + 12*s, y - 19*s).lineTo(x + 20*s, y - 30*s).lineTo(x + 18*s, y - 39*s).strokePath();
    g.fillStyle(0x342a25, 1).fillCircle(x - 3*s, y + s, 2.3*s).fillCircle(x + 10*s, y + s, 2.3*s);
    g.fillStyle(0x694539, 1).fillEllipse(x + 4*s, y + 10*s, 8*s, 5*s);
    g.lineStyle(2, 0xfbf1d6, 0.9).strokeEllipse(x, y + 1*s, 44*s, 51*s);
  }

  drawWolf(g, x, y, kind, s = 1) {
    const r = (kind === 'warrior' ? 21 : kind === 'archer' ? 17 : 19) * s;
    const fur = kind === 'warrior' ? C.wolf : kind === 'archer' ? 0x55624c : 0x67614a;
    g.fillStyle(0x101b14, 0.32).fillEllipse(x, y + r * 0.68, r * 2.2, r * 0.75);
    g.fillStyle(fur, 1).fillEllipse(x, y, r * 1.82, r * 1.86);
    g.fillStyle(0x776e53, 1)
      .fillTriangle(x-r*.66,y-r*.35,x-r*.73,y-r*1.36,x-r*.05,y-r*.74)
      .fillTriangle(x+r*.66,y-r*.35,x+r*.73,y-r*1.36,x+r*.05,y-r*.74);
    g.fillStyle(0xd69b78, 1).fillEllipse(x+r*.35,y+r*.22,r*.75,r*.5);
    g.fillStyle(0xd8b277, 1).fillCircle(x-r*.32,y-r*.08,2.2*s).fillCircle(x+r*.36,y-r*.08,2.2*s);
    if (kind === 'warrior') {
      g.lineStyle(4, 0x9a7048, 1).beginPath().moveTo(x+r*.25,y+r*.32).lineTo(x+r*1.65,y-r*.05).strokePath();
      g.fillStyle(0xe1e4e7, 1).fillTriangle(x+r*1.7,y-r*.12,x+r*1.55,y-r*.02,x+r*1.8,y+r*.07);
    } else if (kind === 'archer') {
      g.lineStyle(3, 0xc5b783, 1).beginPath().moveTo(x+r*.9,y-r*.7).lineTo(x+r*1.35,y).lineTo(x+r*.9,y+r*.7).strokePath();
      g.lineStyle(2, 0xffffff, 1).beginPath().moveTo(x+r*.75,y).lineTo(x+r*1.38,y).strokePath();
    } else {
      g.lineStyle(4, 0xc3a36d, 1).beginPath().moveTo(x+r*.4,y+r*.15).lineTo(x+r*1.75,y-r*.7).strokePath();
      g.fillStyle(0xd3c49d, 1).fillTriangle(x+r*1.86,y-r*.78,x+r*1.55,y-r*.69,x+r*1.73,y-r*.48);
    }
  }

  drawElite(g, x, y, finalBoss = false, scale = 1) {
    const r = (finalBoss ? 46 : 36) * scale;
    const fur = finalBoss ? C.wolfDark : 0x704947;
    const ring = finalBoss ? 0xd34d52 : 0x8cc45d;
    g.lineStyle(Math.max(1.3, 4 * scale), ring, 0.72).strokeCircle(x, y + 10 * scale, r * 1.48);
    g.lineStyle(Math.max(0.8, 2 * scale), finalBoss ? 0xffc56f : 0xc6df83, 0.65).strokeCircle(x, y + 10 * scale, r * 1.22);
    g.fillStyle(0x101b14, 0.35).fillEllipse(x, y + r*.66, r*2.15, r*.72);
    g.fillStyle(fur, 1).fillEllipse(x, y, r*1.82, r*1.86);
    g.fillStyle(finalBoss ? 0x58434a : 0x88604f, 1)
      .fillTriangle(x-r*.66,y-r*.35,x-r*.73,y-r*1.36,x-r*.05,y-r*.74)
      .fillTriangle(x+r*.66,y-r*.35,x+r*.73,y-r*1.36,x+r*.05,y-r*.74);
    g.fillStyle(0xb9694f, 1).fillEllipse(x+r*.35,y+r*.22,r*.75,r*.5);
    g.fillStyle(0xffc56f, 1).fillCircle(x-r*.32,y-r*.08,4).fillCircle(x+r*.36,y-r*.08,4);
    if (finalBoss) {
      g.lineStyle(Math.max(2,9*scale),0x201a20,1).beginPath()
        .moveTo(x-r*.55,y-r*.64).lineTo(x-r*1.2,y-r*1.08).lineTo(x-r*1.5,y-r*1.62)
        .moveTo(x+r*.55,y-r*.64).lineTo(x+r*1.2,y-r*1.08).lineTo(x+r*1.5,y-r*1.62).strokePath();
      g.fillStyle(0x772f3a,1)
        .fillTriangle(x-r*1.58,y+r*.08,x-r*.88,y-r*.4,x-r*.86,y+r*.58)
        .fillTriangle(x+r*1.58,y+r*.08,x+r*.88,y-r*.4,x+r*.86,y+r*.58);
    } else {
      g.lineStyle(Math.max(1.5,5*scale),0xc6d982,1).beginPath()
        .moveTo(x-r*.62,y-r*.56).lineTo(x-r*1.02,y-r*1.1).lineTo(x-r*1.36,y-r*1.16)
        .moveTo(x-r*1.02,y-r*1.1).lineTo(x-r*.94,y-r*1.48)
        .moveTo(x+r*.62,y-r*.56).lineTo(x+r*1.02,y-r*1.1).lineTo(x+r*1.36,y-r*1.16)
        .moveTo(x+r*1.02,y-r*1.1).lineTo(x+r*.94,y-r*1.48).strokePath();
      g.fillStyle(0xb4cb68,1)
        .fillTriangle(x-r*1.38,y+r*.12,x-r*.8,y-r*.36,x-r*.8,y+r*.55)
        .fillTriangle(x+r*1.38,y+r*.12,x+r*.8,y-r*.36,x+r*.8,y+r*.55);
    }
  }

  drawCrescent(g, x, y, r, color, direction, alpha = 0.9) {
    const inner = r * 0.72; const start = direction - 1.05; const segments = 12;
    g.fillStyle(color, alpha);
    for (let i = 0; i < segments; i += 1) {
      const a = start + 2.1 * i / segments; const b = start + 2.1 * (i + 1) / segments;
      const ax = x + Math.cos(a) * r; const ay = y + Math.sin(a) * r;
      const bx = x + Math.cos(b) * r; const by = y + Math.sin(b) * r;
      const ix = x + Math.cos(a) * inner; const iy = y + Math.sin(a) * inner;
      const jx = x + Math.cos(b) * inner; const jy = y + Math.sin(b) * inner;
      g.fillTriangle(ax, ay, bx, by, ix, iy).fillTriangle(bx, by, jx, jy, ix, iy);
    }
  }

  drawProjectile(g, x, y, color) {
    g.lineStyle(6, color, 0.28).beginPath().moveTo(x - 20, y + 6).lineTo(x + 6, y - 2).strokePath();
    g.fillStyle(color, 0.25).fillCircle(x, y, 12);
    g.fillStyle(color, 1).fillCircle(x, y, 6);
    g.fillStyle(0xffffff, 0.95).fillCircle(x - 2, y - 2, 2);
  }

  drawCharacterPanel(g, x, y, w, h) {
    this.panel(g, x, y, w, h, 0x14271c);
    this.label(x + 24, y + 22, '角色與敵人剪影', 22, '#f2d99b', '700');
    this.label(x + 24, y + 52, '輪廓先行，武器與色彩作輔助', 13, '#aebfa5');
    const rows = [
      { title: '守林者 · 羊主題半獸人', kind: 'hero', tint: 0xefe1bc },
      { title: '狼人戰士 · 半月揮砍', kind: 'warrior', tint: 0xd28b70 },
      { title: '狼人弓箭手 · 保持距離', kind: 'archer', tint: 0xb8c58d },
      { title: '狼人長矛兵 · 突進', kind: 'spear', tint: 0xc5a66e },
      { title: '狼人小首領 · 苔角護甲', kind: 'mini', tint: 0xc6d982 },
      { title: '狼人首領 · 熔紅巨角', kind: 'boss', tint: 0xe88168 },
    ];
    rows.forEach((row, i) => {
      const rowY = y + 106 + i * 78;
      g.fillStyle(0x203629, 0.72).fillRoundedRect(x + 18, rowY, w - 36, 66, 10);
      g.fillStyle(Phaser.Display.Color.HexStringToColor(row.tint).color, 1).fillRoundedRect(x + 18, rowY, 4, 66, 2);
      if (row.kind === 'hero') this.drawHero(g, x + 65, rowY + 34, 0.58);
      else if (row.kind === 'mini') this.drawElite(g, x + 65, rowY + 35, false, 0.52);
      else if (row.kind === 'boss') this.drawElite(g, x + 65, rowY + 37, true, 0.42);
      else this.drawWolf(g, x + 65, rowY + 34, row.kind, 0.66);
      g.fillStyle(row.tint, 1).fillRoundedRect(x + 108, rowY + 20, 4, 26, 2);
      this.label(x + 122, rowY + 22, row.title, 14, '#e8e2d0', '700');
    });
  }

  drawPalettePanel(g, x, y, w, h) {
    this.panel(g, x, y, w, h, 0x101f17);
    this.label(x + 22, y + 18, '色彩與戰鬥辨識', 18, '#f2d99b', '700');
    const swatches = [
      ['森林底色', 0x193b27], ['玩家彈幕', C.yellow], ['進化彈幕', C.purple],
      ['敵方箭矢／斬擊', C.white], ['敵方蓄力', C.red], ['森林精華', C.blue],
      ['HUD 暖金', C.gold], ['羊毛象牙白', C.wool],
    ];
    swatches.forEach(([name, color], i) => {
      const sx = x + 24 + i * 164;
      g.fillStyle(color, 1).fillRoundedRect(sx, y + 64, 30, 30, 7);
      g.lineStyle(1, 0xffffff, 0.24).strokeRoundedRect(sx, y + 64, 30, 30, 7);
      this.label(sx + 40, y + 70, name, 12, '#c5cfbd');
    });
    this.drawCrescent(g, x + 1080, y + 143, 32, C.red, 0, 0.9);
    this.drawCrescent(g, x + 1160, y + 143, 32, C.white, 0, 0.92);
    this.label(x + 1210, y + 135, '紅色蓄力  →  白色揮砍', 13, '#d9dece', '700');
  }
}
