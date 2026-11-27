import Phaser from 'phaser';
import BALANCE from '../../config/game-balance.json';

const WORLD = BALANCE.world;
const VIEW = { width: 960, height: 640 };
const TOTAL_WAVES = BALANCE.waves.total;
const WAVE_DURATION_MS = BALANCE.waves.combatDurationMs;
const PLAYER_INVULNERABILITY_FRAMES = BALANCE.player.invulnerabilityFrames;

const UPGRADE_POOL = [
  { id: 'bulletPower', title: '靈角威力', description: '每發彈幕傷害提高', color: 0xf0ba74 },
  { id: 'bulletTempo', title: '連射節奏', description: '彈幕發射間隔縮短', color: 0xe99a69 },
  { id: 'barrageFan', title: '扇形齊射', description: '每次多發射 1 顆彈幕', color: 0xe5d18c },
  { id: 'bulletSpeed', title: '疾風彈道', description: '彈幕飛行速度提高', color: 0x93cbed },
  { id: 'forestHeart', title: '森林之心', description: '最大生命值增加', color: 0x86c58c },
  { id: 'barkArmor', title: '荊棘護甲', description: '受到傷害減少 12%（最高 60%）', color: 0x92dfb1 },
  { id: 'forestBloom', title: '森林療癒', description: '每秒恢復 2 點生命', color: 0x7bd6aa },
  { id: 'essenceReach', title: '靈息牽引', description: '森林精華吸取範圍 +80', color: 0x72c9d0 },
  { id: 'experienceGain', title: '靈感共鳴', description: '經驗獲取量 +25%', color: 0x8dc8ff },
  { id: 'lightHooves', title: '輕蹄步伐', description: '移動速度提高', color: 0x95c9ba },
];

const OBSTACLE_SPOTS = [
  { x: 430, y: 410, kind: 'tree' },
  { x: 760, y: 620, kind: 'rock' },
  { x: 1050, y: 450, kind: 'tree' },
  { x: 1770, y: 560, kind: 'tree' },
  { x: 2280, y: 460, kind: 'rock' },
  { x: 560, y: 1360, kind: 'tree' },
  { x: 980, y: 1210, kind: 'rock' },
  { x: 1760, y: 1320, kind: 'tree' },
  { x: 2320, y: 1220, kind: 'rock' },
  { x: 1400, y: 1530, kind: 'tree' },
  { x: 1260, y: 700, kind: 'rock' },
  { x: 1550, y: 1050, kind: 'tree' },
];

export class ForestSurvivorScene extends Phaser.Scene {
  constructor() {
    super('ForestSurvivorScene');
  }

  create() {
    this.simClock = 0;
    this.survivalMs = 0;
    this.started = false;
    this.screenStage = 'title';
    this.difficultyMultiplier = 1;
    this.phase = 'survival';
    this.wave = 1;
    this.waveElapsedMs = 0;
    this.shopMaterials = 0;
    this.shopChoices = [];
    this.shopRefreshCount = 0;
    this.finished = false;
    this.choosing = false;
    this.kills = 0;
    this.level = 1;
    this.experience = 0;
    this.experienceToNext = BALANCE.progression.firstExperienceThreshold;
    this.experienceGainMultiplier = BALANCE.progression.experienceGainMultiplierStart;
    this.pendingLevelUps = 0;
    this.awaitingWaveShop = false;
    this.projectileDamage = BALANCE.player.projectileDamage;
    this.projectileCooldown = BALANCE.player.projectileCooldownMs;
    this.projectileSpeed = BALANCE.player.projectileSpeed;
    this.projectileCount = BALANCE.player.projectileCount;
    this.projectileSpread = BALANCE.player.projectileSpreadRadians;
    this.nextShotAt = BALANCE.player.firstProjectileDelayMs;
    this.barrageEvolved = false;
    this.playerSpeed = BALANCE.player.moveSpeed;
    this.playerMaxHp = BALANCE.player.maxHealth;
    this.playerHp = this.playerMaxHp;
    this.defenseReduction = BALANCE.player.defenseReduction;
    this.regenPerSecond = BALANCE.player.regenerationPerSecond;
    this.essencePickupRange = BALANCE.player.essencePickupRange;
    this.abilityCooldown = BALANCE.playerAbility.cooldownMs;
    this.abilityDamage = BALANCE.playerAbility.damagePerProjectile;
    this.abilityProjectileCount = BALANCE.playerAbility.projectileCount;
    this.abilityReadyAt = 0;
    this.invulnerabilityFrames = 0;
    this.nextSpearSpawnAt = Number.POSITIVE_INFINITY;
    this.nextArcherSpawnAt = Number.POSITIVE_INFINITY;
    this.nextWarriorSpawnAt = BALANCE.spawning.firstWarriorSpawnDelayMs;
    this.miniBossSpawned = false;
    this.spawnedBoss = false;
    this.particles = [];
    this.rings = [];
    this.slashEffects = [];
    this.overlay = null;
    this.reducedShake = false;

    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
    this.makeCollisionTexture();
    this.drawForest();
    this.createObstacleGroup();
    this.createGroups();
    this.createPlayer();
    this.createHud();
    this.createInput();
    this.createFeedbackLayer();

    this.physics.add.collider(this.player, this.obstacles);
    this.physics.add.collider(this.enemies, this.obstacles);
    this.physics.add.collider(this.projectiles, this.obstacles, (projectile) => projectile.destroy());
    this.physics.add.collider(this.playerProjectiles, this.obstacles, (projectile) => projectile.destroy());
    this.physics.add.overlap(this.player, this.essenceOrbs, this.collectEssence, undefined, this);
    this.physics.add.overlap(this.player, this.projectiles, this.onArrowHit, undefined, this);
    this.physics.add.overlap(this.playerProjectiles, this.enemies, this.onPlayerBulletHit, undefined, this);

    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setBackgroundColor('#173422');
    this.updateHud();
    this.physics.pause();
    this.showStartScreen();
  }

  makeCollisionTexture() {
    if (this.textures.exists('collision-dot')) return;
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    graphics.fillStyle(0xffffff, 1);
    graphics.fillRect(0, 0, 64, 64);
    graphics.generateTexture('collision-dot', 64, 64);
    graphics.destroy();
  }

  drawForest() {
    this.mapArt = this.add.graphics().setDepth(-20);
    this.mapArt.fillStyle(0x193b27, 1).fillRect(0, 0, WORLD.width, WORLD.height);

    for (let i = 0; i < 310; i += 1) {
      const x = (i * 137.5 + 42) % WORLD.width;
      const y = (i * 89.3 + 31) % WORLD.height;
      const radius = 14 + ((i * 17) % 24);
      const palette = [0x20472d, 0x285332, 0x315b35, 0x234d31, 0x3b6039];
      this.mapArt.fillStyle(palette[(i * 7) % palette.length], 0.38);
      this.mapArt.fillCircle(x, y, radius);
    }

    for (let i = 0; i < 250; i += 1) {
      const x = (i * 211.7 + 83) % WORLD.width;
      const y = (i * 163.1 + 57) % WORLD.height;
      this.mapArt.fillStyle(i % 3 === 0 ? 0x9aaf5c : 0x778f4c, 0.55);
      this.mapArt.fillEllipse(x, y, 8, 3);
    }

    this.mapArt.lineStyle(9, 0x426342, 0.42);
    this.mapArt.strokeRect(18, 18, WORLD.width - 36, WORLD.height - 36);
    this.mapArt.fillStyle(0x102b1c, 0.2).fillRect(0, 0, WORLD.width, 24);
    this.mapArt.fillStyle(0x102b1c, 0.2).fillRect(0, WORLD.height - 24, WORLD.width, 24);
  }

  createObstacleGroup() {
    this.obstacles = this.physics.add.staticGroup();
    this.obstacleArt = this.add.graphics().setDepth(1);

    for (const spot of OBSTACLE_SPOTS) {
      const obstacle = this.obstacles.create(spot.x, spot.y, 'collision-dot');
      obstacle.setVisible(false);
      obstacle.setScale(spot.kind === 'tree' ? 0.7 : 0.52);
      obstacle.refreshBody();
      obstacle.kind = spot.kind;

      if (spot.kind === 'tree') {
        this.obstacleArt.fillStyle(0x563d2d, 1).fillRoundedRect(spot.x - 10, spot.y - 6, 20, 42, 8);
        this.obstacleArt.fillStyle(0x255739, 1).fillCircle(spot.x, spot.y - 25, 36);
        this.obstacleArt.fillStyle(0x397047, 0.95).fillCircle(spot.x - 20, spot.y - 20, 22);
        this.obstacleArt.fillStyle(0x4d7950, 0.85).fillCircle(spot.x + 19, spot.y - 18, 19);
        this.obstacleArt.fillStyle(0x6f914f, 0.35).fillCircle(spot.x - 7, spot.y - 37, 11);
      } else {
        this.obstacleArt.fillStyle(0x5c6752, 1).fillEllipse(spot.x, spot.y, 58, 42);
        this.obstacleArt.fillStyle(0x879071, 0.8).fillEllipse(spot.x - 9, spot.y - 8, 22, 11);
        this.obstacleArt.lineStyle(2, 0x37483c, 0.8).strokeEllipse(spot.x + 3, spot.y + 1, 43, 29);
      }
    }
  }

  createGroups() {
    this.enemies = this.physics.add.group({ allowGravity: false });
    this.projectiles = this.physics.add.group({ allowGravity: false });
    this.playerProjectiles = this.physics.add.group({ allowGravity: false });
    this.essenceOrbs = this.physics.add.group({ allowGravity: false });
    this.actorsArt = this.add.graphics().setDepth(5);
    this.effectArt = this.add.graphics().setDepth(7);
  }

  createBody(x, y, radius, group = null) {
    const body = this.physics.add.image(x, y, 'collision-dot');
    body.setVisible(false);
    body.body.setAllowGravity(false);
    body.body.setCircle(radius, 32 - radius, 32 - radius);
    body.body.setCollideWorldBounds(true);
    body.setDepth(y);
    if (group) group.add(body);
    return body;
  }

  createPlayer() {
    this.player = this.createBody(WORLD.width / 2, WORLD.height / 2, 20);
    this.player.body.setMaxVelocity(500, 500);
    this.player.facingX = 1;
    this.player.facingY = 0;
  }

  createHud() {
    const panel = (x, y, width, height, alpha = 0.86) => {
      const shape = this.add.rectangle(x, y, width, height, 0x0b1c14, alpha)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(100);
      shape.setStrokeStyle(1, 0xc9b77e, 0.22);
      return shape;
    };
    const label = (x, y, text, size = 16, color = '#f4e9c8') => this.add.text(x, y, text, {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif',
      fontSize: `${size}px`,
      color,
      fontStyle: '600',
    }).setScrollFactor(0).setDepth(102);

    panel(20, 18, 310, 112, 0.84);
    panel(790, 18, 150, 76, 0.84);
    panel(20, 548, 500, 70, 0.8);
    this.experienceTrack = this.add.rectangle(16, 4, VIEW.width - 32, 10, 0x263a2d, 1)
      .setOrigin(0, 0).setScrollFactor(0).setDepth(108);
    this.experienceFill = this.add.rectangle(16, 4, VIEW.width - 32, 10, 0x68b9ff, 1)
      .setOrigin(0, 0).setScrollFactor(0).setDepth(109);
    this.experienceHud = label(VIEW.width / 2, 2, '', 10, '#f2f6ff').setOrigin(0.5, 0);
    this.titleHud = label(36, 29, '角鳴秘林', 20, '#f2d99b');
    this.phaseHud = label(38, 58, '秘林生存', 14, '#c9d8b3');
    this.healthHud = label(38, 81, '生命 100 / 100', 14);
    this.healthTrack = this.add.rectangle(38, 106, 265, 10, 0x263a2d, 1).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
    this.healthFill = this.add.rectangle(38, 106, 265, 10, 0xe78562, 1).setOrigin(0, 0.5).setScrollFactor(0).setDepth(102);
    this.survivalStatsHud = label(38, 116, '防禦 0%　·　回復 0.0/秒', 10, '#b9c9aa');
    this.timerHud = label(808, 30, '00:00', 28, '#f2d99b');
    this.timerCaption = label(810, 63, '存活時間', 12, '#c9d8b3');
    this.progressHud = label(36, 557, '彈幕 1 發　·　吸取範圍 68', 15, '#d2e0bc');
    this.killHud = label(36, 585, '擊殺 0　·　森林精華 0', 13, '#bac8a8');
    this.abilityHud = label(535, 566, 'SPACE  360°環形彈幕  可用', 15, '#f2d99b');
    this.helpHud = label(534, 590, 'WASD 移動  ·  自動彈幕射擊', 12, '#b4c3a4');
    this.bossHud = this.add.container(0, 0).setScrollFactor(0).setDepth(103).setVisible(false);
    this.bossNameHud = this.add.text(355, 26, '狼人首領', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '16px', color: '#f4d7ad', fontStyle: '700',
    });
    this.bossTrack = this.add.rectangle(355, 54, 250, 10, 0x2d211d, 1).setOrigin(0, 0.5);
    this.bossFill = this.add.rectangle(355, 54, 250, 10, 0xb65442, 1).setOrigin(0, 0.5);
    this.bossHud.add([this.bossNameHud, this.bossTrack, this.bossFill]);
    this.bossMessage = label(0, 142, '', 20, '#f2d99b').setOrigin(0.5, 0.5).setX(VIEW.width / 2).setAlpha(0);
  }

  createInput() {
    this.keys = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
    });
    this.input.keyboard.on('keydown-SPACE', this.handleSpaceKey, this);
    this.input.keyboard.on('keydown', this.handleUpgradeHotkey, this);
    this.input.keyboard.on('keydown-V', () => { this.reducedShake = !this.reducedShake; }, this);
    this.input.keyboard.on('keydown-R', () => {
      if (this.finished) this.scene.restart();
    }, this);
  }

  createFeedbackLayer() {
    this.bossMessage.setAlpha(0);
  }

  showStartScreen() {
    const centerX = VIEW.width / 2;
    const centerY = VIEW.height / 2;
    this.overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(350);
    const shade = this.add.rectangle(centerX, centerY, VIEW.width, VIEW.height, 0x07120c, 0.8);
    const panel = this.add.rectangle(centerX, centerY, 540, 340, 0x172b1e, 0.97)
      .setStrokeStyle(2, 0xcdb474, 0.72);
    const title = this.add.text(centerX, centerY - 105, '角鳴秘林', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '42px', color: '#efd99d', fontStyle: '700',
    }).setOrigin(0.5);
    const story = this.add.text(centerX, centerY - 46, '狼人入侵森林，守護家園的戰鬥即將開始', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '17px', color: '#d0ddbf',
    }).setOrigin(0.5);
    const controls = this.add.text(centerX, centerY + 2, 'WASD 移動　·　自動彈幕射擊　·　Space 360°環形掃射', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '14px', color: '#b8c8a9',
    }).setOrigin(0.5);
    const button = this.add.rectangle(centerX, centerY + 91, 220, 58, 0x527447, 1)
      .setStrokeStyle(2, 0xd2c58d, 0.82)
      .setInteractive({ useHandCursor: true });
    const buttonText = this.add.text(centerX, centerY + 91, '開始遊戲', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '22px', color: '#fff3d7', fontStyle: '700',
    }).setOrigin(0.5);
    button.on('pointerover', () => button.setFillStyle(0x688d57, 1));
    button.on('pointerout', () => button.setFillStyle(0x527447, 1));
    button.on('pointerdown', () => this.showDifficultyScreen());
    this.overlay.add([shade, panel, title, story, controls, button, buttonText]);
  }

  showDifficultyScreen() {
    if (this.started || this.screenStage === 'difficulty') return;
    this.screenStage = 'difficulty';
    this.overlay?.destroy(true);
    const centerX = VIEW.width / 2;
    const centerY = VIEW.height / 2;
    this.overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(350);
    const shade = this.add.rectangle(centerX, centerY, VIEW.width, VIEW.height, 0x07120c, 0.82);
    const panel = this.add.rectangle(centerX, centerY, 650, 350, 0x172b1e, 0.98)
      .setStrokeStyle(2, 0xcdb474, 0.72);
    const title = this.add.text(centerX, centerY - 112, '選擇難易度', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '32px', color: '#efd99d', fontStyle: '700',
    }).setOrigin(0.5);
    const hint = this.add.text(centerX, centerY - 68, '數字鍵 1、2、3 也可快速選擇', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '15px', color: '#c6d4b6',
    }).setOrigin(0.5);
    const choices = [
      { label: '簡單', percent: `${BALANCE.waves.difficultyModes.easy * 100}%`, multiplier: BALANCE.waves.difficultyModes.easy, color: 0x6c9c61 },
      { label: '普通', percent: `${BALANCE.waves.difficultyModes.normal * 100}%`, multiplier: BALANCE.waves.difficultyModes.normal, color: 0x9a8750 },
      { label: '困難', percent: `${BALANCE.waves.difficultyModes.hard * 100}%`, multiplier: BALANCE.waves.difficultyModes.hard, color: 0xa85d4d },
    ];
    const cardWidth = 178;
    const gap = 18;
    const startX = centerX - cardWidth - gap;
    const children = [shade, panel, title, hint];
    choices.forEach((choice, index) => {
      const x = startX + index * (cardWidth + gap);
      const card = this.add.rectangle(x, centerY + 20, cardWidth, 128, 0x203d2a, 1)
        .setStrokeStyle(2, choice.color, 0.9)
        .setInteractive({ useHandCursor: true });
      const label = this.add.text(x, centerY - 9, choice.label, {
        fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '23px', color: '#fff3d7', fontStyle: '700',
      }).setOrigin(0.5);
      const percent = this.add.text(x, centerY + 30, choice.percent, {
        fontFamily: '"Segoe UI", sans-serif', fontSize: '19px', color: '#d8e4c8',
      }).setOrigin(0.5);
      const key = this.add.text(x, centerY + 65, `按 ${index + 1}`, {
        fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '13px', color: '#b6c5a5',
      }).setOrigin(0.5);
      card.on('pointerover', () => card.setFillStyle(0x2d5338, 1));
      card.on('pointerout', () => card.setFillStyle(0x203d2a, 1));
      card.on('pointerdown', () => this.startGame(choice.multiplier));
      children.push(card, label, percent, key);
    });
    this.overlay.add(children);
  }

  startGame(difficultyMultiplier = 1) {
    if (this.started) return;
    this.difficultyMultiplier = difficultyMultiplier;
    this.started = true;
    this.screenStage = 'game';
    this.overlay?.destroy(true);
    this.overlay = null;
    this.physics.resume();
    const difficultyLabel = difficultyMultiplier === BALANCE.waves.difficultyModes.easy
      ? `簡單 ${BALANCE.waves.difficultyModes.easy * 100}%`
      : difficultyMultiplier === BALANCE.waves.difficultyModes.hard
        ? `困難 ${BALANCE.waves.difficultyModes.hard * 100}%`
        : `普通 ${BALANCE.waves.difficultyModes.normal * 100}%`;
    this.showBanner(`${difficultyLabel}：守住秘林，收集森林精華`, 2800);
  }

  handleUpgradeHotkey(event) {
    if (this.shopOpen) {
      if (event.key?.toLowerCase() === 'd') {
        this.refreshShop();
        return;
      }
      const shopIndex = Number(event.key) - 1;
      if (shopIndex >= 0 && shopIndex < this.shopChoices.length) this.buyShopUpgrade(shopIndex);
      return;
    }
    if (!this.started && this.screenStage === 'difficulty') {
      const difficultyIndex = Number(event.key) - 1;
      const multipliers = [BALANCE.waves.difficultyModes.easy, BALANCE.waves.difficultyModes.normal, BALANCE.waves.difficultyModes.hard];
      if (difficultyIndex >= 0 && difficultyIndex < multipliers.length) this.startGame(multipliers[difficultyIndex]);
      return;
    }
    if (!this.choosing || !this.currentUpgradeChoices) return;
    const index = Number(event.key) - 1;
    if (index < 0 || index > 2) return;
    const choice = this.currentUpgradeChoices[index];
    if (choice) this.chooseUpgrade(choice.id);
  }

  handleSpaceKey() {
    if (this.shopOpen) {
      this.startNextWave();
      return;
    }
    if (!this.started) {
      if (this.screenStage === 'title') this.showDifficultyScreen();
      else this.startGame(1);
      return;
    }
    this.activateShockwave();
  }

  showBanner(message, duration = 1800) {
    this.bossMessage.setText(message).setAlpha(1);
    this.bannerUntil = this.simClock + duration;
  }

  update(_time, rawDelta) {
    if (!this.started || this.finished || this.choosing) return;
    const delta = Math.min(rawDelta, 50);
    this.simClock += delta;
    if (this.invulnerabilityFrames > 0) this.invulnerabilityFrames -= 1;
    if (this.regenPerSecond > 0 && this.playerHp > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.regenPerSecond * delta / 1000);
    }
    if (this.phase === 'survival' || this.phase === 'boss') {
      this.survivalMs += delta;
      this.waveElapsedMs = Math.min(WAVE_DURATION_MS, this.waveElapsedMs + delta);
      if (this.waveElapsedMs >= WAVE_DURATION_MS && this.wave < TOTAL_WAVES
        && !(this.wave === BALANCE.waves.miniBossWave && this.boss?.active)) {
        this.openWaveShop();
        this.updateHud();
        this.drawActors();
        return;
      }
    }

    this.updatePlayer();
    this.updateEnemyBrains();
    this.updateSpawners();
    this.updateProjectileLifetimes();
    this.collectNearbyEssence();
    this.updateTransientEffects(delta);
    this.updateHud();
    this.drawActors();

    if (this.bannerUntil && this.simClock >= this.bannerUntil && !this.finished) {
      this.bossMessage.setAlpha(0);
      this.bannerUntil = 0;
    }
  }

  updatePlayer() {
    let x = Number(this.keys.right.isDown) - Number(this.keys.left.isDown);
    let y = Number(this.keys.down.isDown) - Number(this.keys.up.isDown);
    const length = Math.hypot(x, y) || 1;
    x /= length;
    y /= length;
    if (x || y) {
      this.player.facingX = x;
      this.player.facingY = y;
    }
    this.player.body.setVelocity(x * this.playerSpeed, y * this.playerSpeed);
    if (this.simClock >= this.nextShotAt) {
      const target = this.nearestEnemy(BALANCE.player.nearestTargetRange);
      if (target) {
        this.firePlayerVolley(target);
        this.nextShotAt = this.simClock + this.projectileCooldown;
      }
    }
  }

  firePlayerVolley(target) {
    const baseAngle = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    this.player.aimX = Math.cos(baseAngle);
    this.player.aimY = Math.sin(baseAngle);
    this.player.shotFlashUntil = this.simClock + 100;
    for (let index = 0; index < this.projectileCount; index += 1) {
      const offset = index - (this.projectileCount - 1) / 2;
      this.firePlayerBullet(baseAngle + offset * this.projectileSpread, this.projectileDamage, this.projectileSpeed, this.barrageEvolved ? 0xb45cff : 0xffdf38, BALANCE.player.projectileLifetimeMs);
    }
  }

  firePlayerBullet(angle, damage, speed, color, lifetime) {
    const bullet = this.createBody(this.player.x, this.player.y, 6, this.playerProjectiles);
    bullet.visualType = 'playerBullet';
    bullet.visualColor = color;
    bullet.damage = damage;
    bullet.piercesRemaining = this.barrageEvolved ? BALANCE.evolution.projectilePierces : 0;
    bullet.hitEnemies = new Set();
    bullet.directionX = Math.cos(angle);
    bullet.directionY = Math.sin(angle);
    bullet.body.setVelocity(bullet.directionX * speed, bullet.directionY * speed);
    bullet.expiresAt = this.simClock + lifetime;
    return bullet;
  }

  nearestEnemy(maxDistance) {
    let nearest = null;
    let nearestDistance = maxDistance;
    for (const enemy of this.enemies.getChildren()) {
      if (!enemy.active) continue;
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (distance < nearestDistance) {
        nearest = enemy;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  updateEnemyBrains() {
    for (const enemy of [...this.enemies.getChildren()]) {
      if (!enemy.active) continue;
      if (enemy.kind === 'boss' || enemy.kind === 'miniboss') this.updateBoss(enemy);
      else if (enemy.kind === 'spear') this.updateSpearman(enemy);
      else if (enemy.kind === 'warrior') this.updateWarrior(enemy);
      else this.updateArcher(enemy);
    }
  }

  updateSpearman(enemy) {
    const tuning = BALANCE.enemies.spear;
    const dx = this.player.x - enemy.x;
    const dy = this.player.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;

    if (enemy.attackState === 'chargeWindup') {
      enemy.body.setVelocity(0, 0);
      if (this.simClock >= enemy.attackResolvesAt) {
        enemy.attackState = 'charging';
        enemy.chargeHitResolved = false;
        enemy.chargeUntil = this.simClock + tuning.chargeDurationMs;
        enemy.body.setVelocity(enemy.attackDirectionX * tuning.chargeSpeed, enemy.attackDirectionY * tuning.chargeSpeed);
        this.addSlashEffect(enemy.x, enemy.y, enemy.attackDirectionX, enemy.attackDirectionY, tuning.attackRange, 0xff4545);
      }
      return;
    }
    if (enemy.attackState === 'charging') {
      enemy.body.setVelocity(enemy.attackDirectionX * tuning.chargeSpeed, enemy.attackDirectionY * tuning.chargeSpeed);
      const hitDistance = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (!enemy.chargeHitResolved && hitDistance <= tuning.chargeHitDistance) {
        enemy.chargeHitResolved = true;
        this.damagePlayer(enemy.damage, enemy.attackDirectionX, enemy.attackDirectionY);
        this.spawnParticles(enemy.x, enemy.y, 0xff8880, 10, 170);
      }
      if (this.simClock >= enemy.chargeUntil) {
        enemy.attackState = 'idle';
        enemy.body.setVelocity(0, 0);
        enemy.attackRecoveryUntil = this.simClock + tuning.recoveryMs;
      }
      return;
    }
    if (this.simClock < enemy.attackRecoveryUntil) {
      enemy.body.setVelocity(0, 0);
      return;
    }

    if (distance > tuning.stopDistance) enemy.body.setVelocity((dx / distance) * enemy.moveSpeed, (dy / distance) * enemy.moveSpeed);
    else enemy.body.setVelocity(0, 0);

    if (distance <= tuning.attackRange && this.simClock >= enemy.nextAttackAt) {
      enemy.nextAttackAt = this.simClock + enemy.attackCooldown;
      enemy.attackDirectionX = dx / distance;
      enemy.attackDirectionY = dy / distance;
      enemy.attackState = 'chargeWindup';
      enemy.attackResolvesAt = this.simClock + tuning.windupMs;
    }
  }

  updateWarrior(enemy) {
    const tuning = BALANCE.enemies.warrior;
    const dx = this.player.x - enemy.x;
    const dy = this.player.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    enemy.facingX = dx / distance;
    enemy.facingY = dy / distance;

    if (enemy.attackState === 'windup') {
      enemy.body.setVelocity(0, 0);
      if (this.simClock >= enemy.attackResolvesAt) {
        const hitDx = this.player.x - enemy.x;
        const hitDy = this.player.y - enemy.y;
        const hitDistance = Math.hypot(hitDx, hitDy);
        const facingDot = (hitDx * enemy.attackDirectionX + hitDy * enemy.attackDirectionY) / (hitDistance || 1);
        this.addSlashEffect(enemy.x, enemy.y, enemy.attackDirectionX, enemy.attackDirectionY, tuning.attackRange, 0xffffff, 'crescent');
        if (hitDistance <= tuning.attackRange && facingDot >= 0.34) {
          this.damagePlayer(enemy.damage, enemy.attackDirectionX, enemy.attackDirectionY);
        }
        enemy.attackState = 'idle';
        enemy.attackRecoveryUntil = this.simClock + tuning.recoveryMs;
      }
      return;
    }
    if (this.simClock < enemy.attackRecoveryUntil) {
      enemy.body.setVelocity(0, 0);
      return;
    }

    if (distance > 42) enemy.body.setVelocity((dx / distance) * enemy.moveSpeed, (dy / distance) * enemy.moveSpeed);
    else enemy.body.setVelocity(0, 0);

    if (distance <= tuning.attackRange && this.simClock >= enemy.nextAttackAt) {
      enemy.nextAttackAt = this.simClock + enemy.attackCooldown;
      enemy.attackDirectionX = dx / distance;
      enemy.attackDirectionY = dy / distance;
      enemy.attackState = 'windup';
      enemy.attackResolvesAt = this.simClock + tuning.windupMs;
    }
  }

  updateArcher(enemy) {
    const tuning = BALANCE.enemies.archer;
    const dx = this.player.x - enemy.x;
    const dy = this.player.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (enemy.attackState === 'windup') {
      enemy.body.setVelocity(0, 0);
      if (this.simClock >= enemy.attackResolvesAt) {
        const aimX = enemy.x + enemy.attackDirectionX * tuning.attackRange;
        const aimY = enemy.y + enemy.attackDirectionY * tuning.attackRange;
        this.fireArrow(enemy.x, enemy.y, aimX, aimY, enemy.damage, tuning.arrowSpeed, tuning.arrowRadius);
        enemy.attackState = 'idle';
        enemy.attackRecoveryUntil = this.simClock + tuning.recoveryMs;
      }
      return;
    }
    if (this.simClock < enemy.attackRecoveryUntil) {
      enemy.body.setVelocity(0, 0);
      return;
    }

    if (distance > tuning.preferredDistance) enemy.body.setVelocity((dx / distance) * enemy.moveSpeed, (dy / distance) * enemy.moveSpeed);
    else if (distance < tuning.minKeepDistance) enemy.body.setVelocity((-dx / distance) * enemy.moveSpeed, (-dy / distance) * enemy.moveSpeed);
    else enemy.body.setVelocity(0, 0);

    if (distance <= tuning.attackRange && this.simClock >= enemy.nextAttackAt) {
      enemy.nextAttackAt = this.simClock + enemy.attackCooldown;
      enemy.attackDirectionX = dx / distance;
      enemy.attackDirectionY = dy / distance;
      enemy.attackState = 'windup';
      enemy.attackResolvesAt = this.simClock + tuning.windupMs;
    }
  }

  updateBoss(boss) {
    const tuning = boss.kind === 'miniboss' ? BALANCE.bosses.miniBoss : BALANCE.bosses.finalBoss;
    const dx = this.player.x - boss.x;
    const dy = this.player.y - boss.y;
    const distance = Math.hypot(dx, dy) || 1;
    const slamRadius = tuning.slamRadius;

    if (boss.rangedState === 'charging') {
      boss.body.setVelocity(0, 0);
      if (this.simClock >= boss.rangedResolvesAt) {
        const damage = Math.round(boss.damage * tuning.rangedDamageMultiplier);
        const halfCount = (tuning.rangedProjectileCount - 1) / 2;
        for (let index = 0; index < tuning.rangedProjectileCount; index += 1) {
          const offset = index - halfCount;
          this.fireBossBolt(boss.x, boss.y, boss.rangedAngle + offset * tuning.rangedSpreadRadians, damage, tuning.rangedProjectileSpeed);
        }
        boss.rangedState = 'idle';
        boss.nextRangedAt = this.simClock + tuning.rangedCooldownMs / this.difficultyMultiplier;
        this.spawnParticles(boss.x, boss.y, 0xe84a64, 12, 160);
      }
    } else if (boss.slamState === 'charging') {
      boss.body.setVelocity(0, 0);
      if (this.simClock - boss.slamStartedAt >= tuning.slamWindupMs) {
        const slamDistance = Phaser.Math.Distance.Between(this.player.x, this.player.y, boss.slamX, boss.slamY);
        this.addShockRing(boss.slamX, boss.slamY, slamRadius, tuning.slamImpactDurationMs, 0xe56e4d);
        this.spawnParticles(boss.slamX, boss.slamY, 0xe68a62, 18, 245);
        if (slamDistance <= slamRadius) this.damagePlayer(boss.damage, dx / distance, dy / distance);
        boss.slamState = 'idle';
        boss.nextSlamAt = this.simClock + tuning.slamCooldownMs / this.difficultyMultiplier;
        this.cameraShake(0.003);
      }
    } else if (distance > (tuning.contactStopDistance ?? 155)) {
      boss.body.setVelocity((dx / distance) * boss.moveSpeed, (dy / distance) * boss.moveSpeed);
    } else {
      boss.body.setVelocity(0, 0);
    }

    if (boss.slamState !== 'charging' && boss.rangedState !== 'charging' && this.simClock >= boss.nextSlamAt) {
      boss.slamState = 'charging';
      boss.slamStartedAt = this.simClock;
      boss.slamX = boss.x;
      boss.slamY = boss.y;
      this.showBanner(boss.kind === 'miniboss' ? '狼人小首領蓄力中！走位躲開震波' : '狼人首領蓄力中！走位躲開震波', 1300);
    }

    if (boss.kind === 'boss' && boss.slamState !== 'charging' && boss.rangedState !== 'charging' && this.simClock >= boss.nextRangedAt) {
      boss.rangedState = 'charging';
      boss.rangedAngle = Math.atan2(dy, dx);
      boss.rangedStartedAt = this.simClock;
      boss.rangedResolvesAt = this.simClock + tuning.rangedWindupMs;
      this.showBanner('狼人首領凝聚魔彈！閃避扇形射擊', 1200);
    }

    if (boss.kind === 'boss' && boss.slamState !== 'charging' && boss.rangedState !== 'charging' && this.simClock >= boss.nextSummonAt) {
      boss.nextSummonAt = this.simClock + tuning.summonCooldownMs / this.difficultyMultiplier;
      const packOffsets = [[-86, -36], [86, -36], [0, 88]];
      for (let index = 0; index < tuning.summonedSpearmen; index += 1) {
        const [offsetX, offsetY] = packOffsets[index % packOffsets.length];
        this.spawnEnemy('spear', boss.x + offsetX, boss.y + offsetY);
      }
      this.spawnParticles(boss.x, boss.y, 0xc15c4d, 20, 195);
      this.showBanner('狼人首領召來狼群！', 1400);
    }
  }

  fireBossBolt(x, y, angle, damage, speed) {
    const bolt = this.createBody(x, y, 9, this.projectiles);
    bolt.visualType = 'bossBolt';
    bolt.visualColor = 0xe84a64;
    bolt.directionX = Math.cos(angle);
    bolt.directionY = Math.sin(angle);
    bolt.body.setVelocity(bolt.directionX * speed, bolt.directionY * speed);
    bolt.damage = damage;
    bolt.expiresAt = this.simClock + 4500;
    return bolt;
  }

  updateSpawners() {
    if (this.phase !== 'survival') return;
    if (this.waveElapsedMs >= WAVE_DURATION_MS) return;
    const elapsedRatio = (this.wave - 1) / (TOTAL_WAVES - 1);
    const intervals = BALANCE.spawning.baseIntervalMs;
    const reductions = BALANCE.spawning.intervalReductionByWaveIndexMs;
    const intervalsByKind = Object.fromEntries(Object.keys(intervals).map((kind) => [
      kind,
      (intervals[kind] - elapsedRatio * reductions[kind]) / this.difficultyMultiplier,
    ]));
    const packSize = (kind) => {
      const config = BALANCE.spawning.packSize[kind];
      if (this.wave < config.unlocksAtWave) return 0;
      return Math.min(config.maximum, config.base + Math.floor((this.wave - config.unlocksAtWave) / config.waveIndexStep));
    };
    const spearPackSize = packSize('spear');
    const archerPackSize = packSize('archer');
    const warriorPackSize = packSize('warrior');
    if (this.wave >= BALANCE.spawning.packSize.spear.unlocksAtWave && this.simClock >= this.nextSpearSpawnAt && this.enemies.countActive() < BALANCE.spawning.activeEnemyCap) {
      this.spawnEnemyPack('spear', spearPackSize);
      this.nextSpearSpawnAt = this.simClock + intervalsByKind.spear;
    }
    if (this.wave >= BALANCE.spawning.packSize.archer.unlocksAtWave && this.simClock >= this.nextArcherSpawnAt && this.enemies.countActive() < BALANCE.spawning.activeEnemyCap) {
      this.spawnEnemyPack('archer', archerPackSize);
      this.nextArcherSpawnAt = this.simClock + intervalsByKind.archer;
    }
    if (this.wave >= BALANCE.spawning.packSize.warrior.unlocksAtWave && this.simClock >= this.nextWarriorSpawnAt && this.enemies.countActive() < BALANCE.spawning.activeEnemyCap) {
      this.spawnEnemyPack('warrior', warriorPackSize);
      this.nextWarriorSpawnAt = this.simClock + intervalsByKind.warrior;
    }
  }

  spawnEnemyPack(kind, amount) {
    for (let index = 0; index < amount; index += 1) {
      if (this.enemies.countActive() >= BALANCE.spawning.hardEnemyCap) break;
      this.spawnEnemy(kind);
    }
  }

  openWaveShop() {
    if (this.shopOpen || this.finished) return;
    this.phase = 'intermission';
    this.shopOpen = false;
    this.choosing = true;
    this.awaitingWaveShop = true;
    this.physics.pause();
    this.bankUncollectedEssence();
    for (const enemy of this.enemies.getChildren()) {
      if (enemy.active && enemy.kind !== 'boss' && enemy.kind !== 'miniboss') enemy.destroy();
    }
    for (const projectile of [...this.projectiles.getChildren(), ...this.playerProjectiles.getChildren()]) projectile.destroy();
    this.shopRefreshCount = 0;
    this.rollShopChoices();
    if (this.pendingLevelUps > 0) this.openUpgradeChoice();
    else this.showWaveShop();
    this.updateHud();
  }

  rollShopChoices() {
    const shopStats = UPGRADE_POOL.filter((item) => BALANCE.progression.waveShopPool.includes(item.id));
    this.shopChoices = shopStats.map((item) => {
      const cost = Phaser.Math.Between(BALANCE.progression.shopPriceMin, BALANCE.progression.shopPriceMax);
      const amount = item.id === 'bulletPower'
        ? Math.round(BALANCE.progression.shopUpgrades.bulletPower.baseIncrease + (cost - BALANCE.progression.shopPriceMin) * BALANCE.progression.shopUpgrades.bulletPower.increasePerPriceAboveMin)
        : item.id === 'forestHeart'
          ? BALANCE.progression.shopUpgrades.maxHealth.baseIncrease + (cost - BALANCE.progression.shopPriceMin) * BALANCE.progression.shopUpgrades.maxHealth.increasePerPriceAboveMin
          : BALANCE.progression.shopUpgrades.defense.baseIncrease + (cost - BALANCE.progression.shopPriceMin) * BALANCE.progression.shopUpgrades.defense.increasePerPriceAboveMin;
      const description = item.id === 'bulletPower'
        ? `攻擊力 +${amount}`
        : item.id === 'forestHeart'
          ? `最大生命值與目前生命 +${amount}`
          : `防禦力 +${Math.round(amount * 100)}%`;
      return { ...item, cost, amount, description };
    });
  }

  showWaveShop() {
    this.phase = 'shop';
    this.shopOpen = true;
    this.choosing = true;
    const centerX = VIEW.width / 2;
    const centerY = VIEW.height / 2;
    this.overlay?.destroy(true);
    this.overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(350);
    const shade = this.add.rectangle(centerX, centerY, VIEW.width, VIEW.height, 0x07120c, 0.82);
    const panel = this.add.rectangle(centerX, centerY, 820, 400, 0x172b1e, 0.98)
      .setStrokeStyle(2, 0xcdb474, 0.78);
    const title = this.add.text(centerX, centerY - 166, `第 ${this.wave} 波結束　·　秘林補給`, {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '28px', color: '#efd99d', fontStyle: '700',
    }).setOrigin(0.5);
    this.shopMaterialsHud = this.add.text(centerX, centerY - 128, `森林精華：${this.shopMaterials.toFixed(1)}　·　D 刷新 ${this.getShopRefreshCost()}　·　1–3 購買`, {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '15px', color: '#c9d8b3',
    }).setOrigin(0.5);
    const children = [shade, panel, title, this.shopMaterialsHud];
    this.shopCards = [];
    const cardWidth = 218;
    const gap = 24;
    const startX = centerX - (cardWidth * 3 + gap * 2) / 2 + cardWidth / 2;
    this.shopChoices.forEach((choice, index) => {
      const x = startX + index * (cardWidth + gap);
      const cost = this.shopCost(index);
      const card = this.add.rectangle(x, centerY - 6, cardWidth, 172, 0x203d2a, 1)
        .setStrokeStyle(2, choice.color, 0.8).setInteractive({ useHandCursor: true });
      const shortcut = this.add.text(x, centerY - 69, `${index + 1}`, {
        fontFamily: '"Segoe UI", sans-serif', fontSize: '13px', color: '#b3c29f',
      }).setOrigin(0.5);
      const itemTitle = this.add.text(x, centerY - 36, choice.title, {
        fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '17px', color: `#${choice.color.toString(16).padStart(6, '0')}`, fontStyle: '700',
        align: 'center', wordWrap: { width: cardWidth - 20 },
      }).setOrigin(0.5);
      const description = this.add.text(x, centerY + 2, choice.description, {
        fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '13px', color: '#d1ddbf', align: 'center', wordWrap: { width: cardWidth - 22 },
      }).setOrigin(0.5);
      const price = this.add.text(x, centerY + 58, `購買　·　${cost} 精華`, {
        fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '14px', color: '#f2d99b', fontStyle: '700',
      }).setOrigin(0.5);
      card.on('pointerover', () => card.setFillStyle(0x2d5338, 1));
      card.on('pointerout', () => card.setFillStyle(0x203d2a, 1));
      card.on('pointerdown', () => this.buyShopUpgrade(index));
      this.shopCards.push({ card, price, cost, bought: false });
      children.push(card, shortcut, itemTitle, description, price);
    });
    const nextWave = this.wave + 1;
    const refreshCost = this.getShopRefreshCost();
    const refreshButton = this.add.rectangle(centerX - 200, centerY + 145, 220, 48, this.shopMaterials >= refreshCost ? 0x385e46 : 0x343b32, 1)
      .setStrokeStyle(1, 0xd2c58d, 0.65).setInteractive({ useHandCursor: this.shopMaterials >= refreshCost });
    const refreshLabel = this.add.text(centerX - 200, centerY + 145, `刷新商店　(D)　${refreshCost} 精華`, {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '14px', color: this.shopMaterials >= refreshCost ? '#fff3d7' : '#9da694', fontStyle: '700',
    }).setOrigin(0.5);
    this.shopRefreshButton = refreshButton;
    this.shopRefreshLabel = refreshLabel;
    refreshButton.on('pointerover', () => {
      if (this.shopMaterials >= refreshCost) refreshButton.setFillStyle(0x4d7955, 1);
    });
    refreshButton.on('pointerout', () => refreshButton.setFillStyle(this.shopMaterials >= refreshCost ? 0x385e46 : 0x343b32, 1));
    refreshButton.on('pointerdown', () => this.refreshShop());
    const button = this.add.rectangle(centerX + 185, centerY + 145, 260, 48, 0x527447, 1)
      .setStrokeStyle(1, 0xd2c58d, 0.8).setInteractive({ useHandCursor: true });
    const buttonLabel = this.add.text(centerX + 185, centerY + 145, `進入第 ${nextWave} 波　(Space)`, {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '17px', color: '#fff3d7', fontStyle: '700',
    }).setOrigin(0.5);
    button.on('pointerover', () => button.setFillStyle(0x688d57, 1));
    button.on('pointerout', () => button.setFillStyle(0x527447, 1));
    button.on('pointerdown', () => this.startNextWave());
    this.overlay.add([...children, refreshButton, refreshLabel, button, buttonLabel]);
  }

  getShopRefreshCost() {
    const { baseCost, costIncreasePerRefresh } = BALANCE.progression.shopRefresh;
    return baseCost + this.shopRefreshCount * costIncreasePerRefresh;
  }

  updateShopRefreshButton() {
    if (!this.shopRefreshButton?.active || !this.shopRefreshLabel?.active) return;
    const cost = this.getShopRefreshCost();
    const canAfford = this.shopMaterials >= cost;
    this.shopRefreshLabel.setText(`刷新商店　(D)　${cost} 精華`).setColor(canAfford ? '#fff3d7' : '#9da694');
    this.shopRefreshButton.setFillStyle(canAfford ? 0x385e46 : 0x343b32, 1);
    if (canAfford && !this.shopRefreshButton.input?.enabled) this.shopRefreshButton.setInteractive({ useHandCursor: true });
    else if (!canAfford && this.shopRefreshButton.input?.enabled) this.shopRefreshButton.disableInteractive();
  }

  refreshShop() {
    if (!this.shopOpen || this.finished) return;
    const cost = this.getShopRefreshCost();
    if (this.shopMaterials < cost) return;
    this.shopMaterials -= cost;
    this.shopRefreshCount += 1;
    this.rollShopChoices();
    this.showWaveShop();
    this.updateHud();
  }

  shopCost(index) {
    return this.shopChoices[index]?.cost ?? 10;
  }

  buyShopUpgrade(index) {
    const offer = this.shopCards?.[index];
    const upgrade = this.shopChoices[index];
    if (!offer || offer.bought || this.shopMaterials < offer.cost) return;
    this.shopMaterials -= offer.cost;
    this.applyUpgrade(upgrade.id, upgrade.amount);
    this.updateShopRefreshButton();
    offer.bought = true;
    offer.card.disableInteractive().setFillStyle(0x314332, 1);
    offer.price.setText('已購買').setColor('#9edc9b');
    this.shopMaterialsHud.setText(`森林精華：${this.shopMaterials.toFixed(1)}　·　D 刷新 ${this.getShopRefreshCost()}　·　1–3 購買`);
    this.updateHud();
  }

  startNextWave() {
    if (!this.shopOpen || this.finished) return;
    this.overlay?.destroy(true);
    this.overlay = null;
    this.shopOpen = false;
    this.awaitingWaveShop = false;
    this.shopChoices = [];
    this.shopCards = [];
    this.choosing = false;
    this.wave += 1;
    this.waveElapsedMs = 0;
    this.nextSpearSpawnAt = this.wave >= BALANCE.spawning.packSize.spear.unlocksAtWave ? this.simClock + BALANCE.spawning.nextWaveSpawnDelayMs.spear : Number.POSITIVE_INFINITY;
    this.nextArcherSpawnAt = this.wave >= BALANCE.spawning.packSize.archer.unlocksAtWave ? this.simClock + BALANCE.spawning.nextWaveSpawnDelayMs.archer : Number.POSITIVE_INFINITY;
    this.nextWarriorSpawnAt = this.simClock + BALANCE.spawning.nextWaveSpawnDelayMs.warrior;
    this.phase = 'survival';
    this.physics.resume();
    if (this.wave === BALANCE.waves.miniBossWave) this.beginMiniBossPhase();
    if (this.wave === TOTAL_WAVES) this.beginBossPhase();
    this.showBanner(this.wave === TOTAL_WAVES ? '狼人首領現身！' : `第 ${this.wave} 波開始！`, 1800);
    this.updateHud();
  }

  spawnPositionNearEdge() {
    const camera = this.cameras.main;
    const side = Phaser.Math.Between(0, 3);
    const margin = 54;
    let x = camera.scrollX + Phaser.Math.Between(40, VIEW.width - 40);
    let y = camera.scrollY + Phaser.Math.Between(72, VIEW.height - 40);
    if (side === 0) y = camera.scrollY - margin;
    if (side === 1) x = camera.scrollX + VIEW.width + margin;
    if (side === 2) y = camera.scrollY + VIEW.height + margin;
    if (side === 3) x = camera.scrollX - margin;
    x = Phaser.Math.Clamp(x, 45, WORLD.width - 45);
    y = Phaser.Math.Clamp(y, 45, WORLD.height - 45);
    return { x, y };
  }

  spawnEnemy(kind, x = undefined, y = undefined) {
    if (this.enemies.countActive() >= BALANCE.spawning.hardEnemyCap) return null;
    if (x === undefined || y === undefined) {
      const spot = this.spawnPositionNearEdge();
      x = spot.x;
      y = spot.y;
    }
    const boss = kind === 'boss';
    const miniBoss = kind === 'miniboss';
    const elite = boss || miniBoss;
    const tuning = boss ? BALANCE.bosses.finalBoss : miniBoss ? BALANCE.bosses.miniBoss : BALANCE.enemies[kind];
    const waveHpScale = boss ? tuning.healthMultiplier : 1 + (this.wave - 1) * BALANCE.enemies.scaling.healthPerWave;
    const waveDamageScale = 1 + (this.wave - 1) * BALANCE.enemies.scaling.damagePerWave;
    const radius = boss ? 34 : miniBoss ? 27 : kind === 'archer' ? 17 : kind === 'warrior' ? 21 : 19;
    const enemy = this.createBody(x, y, radius, this.enemies);
    enemy.kind = kind;
    enemy.hp = Math.round(tuning.health * this.difficultyMultiplier * waveHpScale);
    enemy.maxHp = enemy.hp;
    enemy.moveSpeed = tuning.moveSpeed * this.difficultyMultiplier;
    enemy.damage = Math.round(tuning.damage * this.difficultyMultiplier * waveDamageScale);
    enemy.attackCooldown = (tuning.attackCooldownMs ?? BALANCE.enemies.spear.attackCooldownMs) / this.difficultyMultiplier;
    enemy.nextAttackAt = this.simClock + (tuning.firstAttackDelayMs ?? BALANCE.enemies.spear.firstAttackDelayMs) / this.difficultyMultiplier;
    enemy.flashUntil = 0;
    enemy.nextSlamAt = elite ? this.simClock + tuning.firstSlamDelayMs / this.difficultyMultiplier : Number.POSITIVE_INFINITY;
    enemy.nextSummonAt = boss ? this.simClock + tuning.firstSummonDelayMs / this.difficultyMultiplier : Number.POSITIVE_INFINITY;
    enemy.slamState = 'idle';
    enemy.rangedState = 'idle';
    enemy.nextRangedAt = boss ? this.simClock + tuning.firstRangedDelayMs / this.difficultyMultiplier : Number.POSITIVE_INFINITY;
    enemy.attackState = 'idle';
    enemy.attackRecoveryUntil = 0;
    enemy.facingX = -1;
    enemy.facingY = 0;
    if (elite) this.boss = enemy;
    return enemy;
  }

  beginMiniBossPhase() {
    if (this.miniBossSpawned) return;
    this.miniBossSpawned = true;
    const offset = 390;
    const x = Phaser.Math.Clamp(this.player.x + (this.player.x < WORLD.width / 2 ? offset : -offset), 90, WORLD.width - 90);
    const y = Phaser.Math.Clamp(this.player.y - 70, 90, WORLD.height - 90);
    const miniBoss = this.spawnEnemy('miniboss', x, y);
    this.bossNameHud.setText('狼人小首領');
    this.bossHud.setVisible(true);
    this.showBanner('三分鐘到！狼人小首領現身', 2600);
    this.spawnParticles(miniBoss.x, miniBoss.y, 0xd78262, 22, 190);
    this.cameraShake(0.0022);
  }

  beginBossPhase() {
    if (this.spawnedBoss) return;
    this.spawnedBoss = true;
    this.phase = 'boss';
    const offset = 440;
    const x = Phaser.Math.Clamp(this.player.x + (this.player.x < WORLD.width / 2 ? offset : -offset), 90, WORLD.width - 90);
    const y = Phaser.Math.Clamp(this.player.y - 90, 90, WORLD.height - 90);
    const boss = this.spawnEnemy('boss', x, y);
    this.bossNameHud.setText('狼人首領');
    this.bossHud.setVisible(true);
    this.showBanner('五分鐘已守住！狼人首領現身', 3300);
    this.cameraShake(0.0025);
  }

  fireArrow(x, y, targetX, targetY, damage, speed, radius) {
    const arrow = this.createBody(x, y, radius, this.projectiles);
    arrow.visualType = 'arrow';
    const dx = targetX - x;
    const dy = targetY - y;
    const length = Math.hypot(dx, dy) || 1;
    arrow.body.setVelocity((dx / length) * speed, (dy / length) * speed);
    arrow.damage = damage;
    arrow.expiresAt = this.simClock + 4200;
    arrow.directionX = dx / length;
    arrow.directionY = dy / length;
    return arrow;
  }

  updateProjectileLifetimes() {
    for (const projectile of [...this.projectiles.getChildren(), ...this.playerProjectiles.getChildren()]) {
      if (!projectile.active) continue;
      if (this.simClock >= projectile.expiresAt || projectile.x < 0 || projectile.x > WORLD.width || projectile.y < 0 || projectile.y > WORLD.height) {
        projectile.destroy();
      }
    }
    for (const orb of [...this.essenceOrbs.getChildren()]) {
      if (orb.active && this.simClock >= orb.expiresAt) orb.destroy();
    }
  }

  onArrowHit(_player, arrow) {
    if (!arrow.active) return;
    const dx = arrow.directionX;
    const dy = arrow.directionY;
    this.damagePlayer(arrow.damage, dx, dy);
    arrow.destroy();
  }

  onPlayerBulletHit(bullet, enemy) {
    if (!bullet.active || !enemy.active || bullet.hitEnemies.has(enemy)) return;
    bullet.hitEnemies.add(enemy);
    this.damageEnemy(enemy, bullet.damage, { x: bullet.directionX, y: bullet.directionY });
    this.spawnParticles(bullet.x, bullet.y, bullet.visualColor, 4, 75);
    if (bullet.piercesRemaining > 0) bullet.piercesRemaining -= 1;
    else bullet.destroy();
  }

  damagePlayer(amount, awayX = 0, awayY = 0) {
    if (this.finished || this.invulnerabilityFrames > 0) return;
    const reducedDamage = Math.max(1, Math.round(amount * (1 - this.defenseReduction)));
    this.playerHp = Math.max(0, this.playerHp - reducedDamage);
    this.invulnerabilityFrames = PLAYER_INVULNERABILITY_FRAMES;
    this.player.body.setVelocity(awayX * 155, awayY * 155);
    this.spawnParticles(this.player.x, this.player.y, 0xe98a68, 8, 135);
    this.cameraShake(0.0021);
    if (this.playerHp <= 0) this.finishGame(false);
  }

  damageEnemy(enemy, amount, knockDirection = null) {
    if (!enemy?.active) return;
    enemy.hp -= amount;
    enemy.flashUntil = this.simClock + 110;
    const isElite = enemy.kind === 'boss' || enemy.kind === 'miniboss';
    if (knockDirection && !isElite) {
      enemy.body.setVelocity(knockDirection.x * 135, knockDirection.y * 135);
    }
    if (enemy.hp > 0) return;

    const x = enemy.x;
    const y = enemy.y;
    const wasBoss = enemy.kind === 'boss';
    const wasMiniBoss = enemy.kind === 'miniboss';
    enemy.destroy();
    this.kills += 1;
    this.spawnParticles(x, y, wasBoss || wasMiniBoss ? 0xd78c60 : 0xb2cf77, wasBoss ? 34 : wasMiniBoss ? 26 : 12, wasBoss ? 245 : 175);
    if (wasBoss) {
      if (this.boss === enemy) this.boss = null;
      this.finishGame(true);
    } else {
      if (wasMiniBoss) {
        if (this.boss === enemy) {
          this.boss = null;
          this.bossHud.setVisible(false);
        }
        this.barrageEvolved = true;
        this.projectileDamage += BALANCE.evolution.damageIncrease;
        this.projectileCooldown = Math.max(BALANCE.evolution.minimumCooldownMs, this.projectileCooldown * BALANCE.evolution.cooldownMultiplier);
        this.projectileCount = Math.min(BALANCE.upgrades.projectileCountMaximum, this.projectileCount + BALANCE.evolution.additionalProjectiles);
        this.projectileSpeed += BALANCE.evolution.projectileSpeedIncrease;
        this.addShockRing(x, y, BALANCE.evolution.visualRingRadius, BALANCE.evolution.visualRingDurationMs, 0xb45cff);
        this.spawnParticles(this.player.x, this.player.y, 0xb45cff, 34, 250);
        this.showBanner('彈幕進化：貫穿靈角！', 2800);
        this.cameraShake(0.0028);
      }
      this.dropEssence(x, y, wasMiniBoss ? BALANCE.bosses.miniBoss.essenceDrop : BALANCE.progression.ordinaryEssenceValue);
    }
  }

  dropEssence(x, y, value = 1) {
    const orb = this.createBody(x, y, 9, this.essenceOrbs);
    orb.visualType = 'essence';
    orb.value = value;
    orb.expiresAt = this.simClock + BALANCE.progression.essenceLifetimeMs;
    orb.driftX = Phaser.Math.Between(-22, 22);
    orb.driftY = Phaser.Math.Between(-22, 22);
    orb.body.setVelocity(orb.driftX, orb.driftY);
  }

  collectEssence(_player, orb) {
    if (!orb.active || this.choosing || this.finished) return;
    orb.destroy();
    const value = orb.value ?? 1;
    this.shopMaterials += value;
    this.grantExperience(value * this.experienceGainMultiplier);
    this.spawnParticles(this.player.x, this.player.y, 0xa8dc83, 6, 100);
    this.updateHud();
  }

  grantExperience(amount) {
    this.experience += amount;
    while (this.experience >= this.experienceToNext) {
      this.experience -= this.experienceToNext;
      this.level += 1;
      this.experienceToNext = BALANCE.progression.firstExperienceThreshold + (this.level - 1) * BALANCE.progression.experienceThresholdIncreasePerLevel;
      this.pendingLevelUps += 1;
    }
    this.updateHud();
  }

  bankUncollectedEssence() {
    let uncollectedValue = 0;
    for (const orb of [...this.essenceOrbs.getChildren()]) {
      if (!orb.active) continue;
      uncollectedValue += orb.value ?? 1;
      orb.destroy();
    }
    if (uncollectedValue <= 0) return;
    const retainedValue = uncollectedValue * BALANCE.progression.waveEndUncollectedEssenceRetention;
    this.shopMaterials += retainedValue;
    this.grantExperience(retainedValue * this.experienceGainMultiplier);
    this.spawnParticles(this.player.x, this.player.y, 0x63c7ff, Math.min(24, 6 + uncollectedValue * 2), 145);
  }

  collectNearbyEssence() {
    for (const orb of [...this.essenceOrbs.getChildren()]) {
      if (!orb.active) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, orb.x, orb.y) <= this.essencePickupRange) {
        this.collectEssence(this.player, orb);
        if (this.choosing || this.finished) return;
      }
    }
  }

  openUpgradeChoice() {
    if (this.finished) return;
    this.choosing = true;
    this.physics.pause();
    const pool = UPGRADE_POOL.filter((item) => BALANCE.progression.waveUpgradePool.includes(item.id)
      && !BALANCE.progression.waveShopPool.includes(item.id));
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.showUpgradeOverlay(pool.slice(0, 3));
    this.updateHud();
  }

  showUpgradeOverlay(choices) {
    this.currentUpgradeChoices = choices;
    const centerX = VIEW.width / 2;
    const centerY = VIEW.height / 2;
    this.overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(300);
    const shade = this.add.rectangle(centerX, centerY, VIEW.width, VIEW.height, 0x07120c, 0.78);
    const panel = this.add.rectangle(centerX, centerY, 760, 340, 0x152b1d, 0.98).setStrokeStyle(2, 0xcab477, 0.65);
    const title = this.add.text(centerX, centerY - 132, '森林精華共鳴', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '30px', color: '#f2d99b', fontStyle: '700',
    }).setOrigin(0.5);
    const hint = this.add.text(centerX, centerY - 93, '選擇一項升級，繼續守護秘林', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '16px', color: '#cad7b7',
    }).setOrigin(0.5);
    const cardWidth = 218;
    const gap = 18;
    const startX = centerX - cardWidth - gap;
    const children = [shade, panel, title, hint];

    choices.forEach((choice, index) => {
      const x = startX + index * (cardWidth + gap);
      const card = this.add.rectangle(x, centerY + 23, cardWidth, 156, 0x203d2a, 1)
        .setStrokeStyle(2, choice.color, 0.8)
        .setInteractive({ useHandCursor: true });
      const indexLabel = this.add.text(x, centerY - 23, `按 ${index + 1} 選擇`, {
        fontFamily: '"Segoe UI", sans-serif', fontSize: '13px', color: '#b3c29f',
      }).setOrigin(0.5);
      const cardTitle = this.add.text(x, centerY + 9, choice.title, {
        fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '20px', color: `#${choice.color.toString(16).padStart(6, '0')}`, fontStyle: '700',
      }).setOrigin(0.5);
      const description = this.add.text(x, centerY + 48, choice.description, {
        fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '14px', color: '#d1ddbf', align: 'center', wordWrap: { width: cardWidth - 28 },
      }).setOrigin(0.5);
      card.on('pointerover', () => card.setFillStyle(0x2d5338, 1));
      card.on('pointerout', () => card.setFillStyle(0x203d2a, 1));
      card.on('pointerdown', () => this.chooseUpgrade(choice.id));
      children.push(card, indexLabel, cardTitle, description);
    });

    this.overlay.add(children);
  }

  chooseUpgrade(id) {
    if (!this.choosing) return;
    this.applyUpgrade(id);
    this.overlay?.destroy(true);
    this.overlay = null;
    this.currentUpgradeChoices = null;
    if (this.awaitingWaveShop) {
      this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);
      if (this.pendingLevelUps > 0) {
        this.openUpgradeChoice();
      } else {
        this.awaitingWaveShop = false;
        this.showWaveShop();
      }
      this.updateHud();
      return;
    }
    this.choosing = false;
    this.physics.resume();
    this.showBanner('\u5347\u7d1a\u5b8c\u6210\uff1a' + UPGRADE_POOL.find((item) => item.id === id).title, 1500);
    this.updateHud();
  }

  applyUpgrade(id, amount = null) {
    const upgrades = BALANCE.upgrades;
    if (id === 'bulletPower') this.projectileDamage += amount ?? upgrades.bulletPowerDamage;
    if (id === 'bulletTempo') this.projectileCooldown = Math.max(upgrades.bulletTempoMinimumCooldownMs, this.projectileCooldown * upgrades.bulletTempoMultiplier);
    if (id === 'barrageFan') this.projectileCount = Math.min(upgrades.projectileCountMaximum, this.projectileCount + upgrades.barrageFanProjectiles);
    if (id === 'bulletSpeed') this.projectileSpeed += upgrades.bulletSpeedIncrease;
    if (id === 'forestHeart') {
      const healthIncrease = amount ?? upgrades.maxHealthIncrease;
      this.playerMaxHp += healthIncrease;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + healthIncrease);
    }
    if (id === 'barkArmor') this.defenseReduction = Math.min(BALANCE.player.defenseReductionCap, this.defenseReduction + (amount ?? upgrades.defenseIncrease));
    if (id === 'forestBloom') this.regenPerSecond += upgrades.regenerationIncreasePerSecond;
    if (id === 'essenceReach') this.essencePickupRange += upgrades.essenceRangeIncrease;
    if (id === 'experienceGain') this.experienceGainMultiplier = Math.min(BALANCE.progression.experienceGainMultiplierCap, this.experienceGainMultiplier + upgrades.experienceGainIncrease);
    if (id === 'lightHooves') this.playerSpeed += upgrades.moveSpeedIncrease;
    this.updateHud();
  }

  activateShockwave() {
    if (this.finished || this.choosing || this.simClock < this.abilityReadyAt) return;
    this.abilityReadyAt = this.simClock + this.abilityCooldown;
    this.addShockRing(this.player.x, this.player.y, BALANCE.playerAbility.visualRingRadius, BALANCE.playerAbility.visualRingDurationMs, 0xffdf38);
    this.spawnParticles(this.player.x, this.player.y, 0xffdf38, 30, 260);
    this.cameraShake(0.0028);
    for (let index = 0; index < this.abilityProjectileCount; index += 1) {
      const angle = (Math.PI * 2 * index) / this.abilityProjectileCount;
      this.firePlayerBullet(angle, this.abilityDamage, BALANCE.playerAbility.projectileSpeed, 0xffdf38, BALANCE.playerAbility.projectileLifetimeMs);
    }
    this.showBanner('羊角環形掃射！', 900);
    this.updateHud();
  }

  addShockRing(x, y, maxRadius, duration, color) {
    this.rings.push({ x, y, maxRadius, duration, age: 0, color });
  }

  addSlashEffect(x, y, directionX, directionY, range, color, style = 'beam') {
    this.slashEffects.push({ x, y, directionX, directionY, range, color, style, age: 0, duration: 240 });
    this.spawnParticles(x + directionX * range * 0.72, y + directionY * range * 0.72, color, 7, 125);
  }

  spawnParticles(x, y, color, count = 8, speed = 120) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (i % 2) * 0.13;
      const velocity = speed * (0.42 + ((i * 13) % 10) / 14);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 16,
        age: 0,
        duration: 360 + (i % 4) * 55,
        color,
        radius: 2 + (i % 3),
      });
    }
  }

  updateTransientEffects(delta) {
    for (const particle of this.particles) {
      particle.age += delta;
      particle.x += particle.vx * (delta / 1000);
      particle.y += particle.vy * (delta / 1000);
      particle.vx *= 0.975;
      particle.vy = particle.vy * 0.975 + 19 * (delta / 1000);
    }
    this.particles = this.particles.filter((particle) => particle.age < particle.duration);
    for (const ring of this.rings) ring.age += delta;
    this.rings = this.rings.filter((ring) => ring.age < ring.duration);
    for (const slash of this.slashEffects) slash.age += delta;
    this.slashEffects = this.slashEffects.filter((slash) => slash.age < slash.duration);
  }

  impactFeedback(x, y, type = 'hit') {
    this.spawnParticles(x, y, type === 'bullet' ? 0xf1d092 : 0xf3e5b5, 5, 90);
    if (type !== 'bullet') this.cameraShake(0.001);
  }

  cameraShake(intensity) {
    if (!this.reducedShake) this.cameras.main.shake(75, intensity * 0.65, true);
  }

  updateHud() {
    const experienceRatio = Phaser.Math.Clamp(this.experience / this.experienceToNext, 0, 1);
    this.experienceFill.setSize((VIEW.width - 32) * experienceRatio, 10);
    this.experienceHud.setText(`Lv.${this.level} XP ${Math.floor(this.experience)} / ${this.experienceToNext}${this.pendingLevelUps ? ` | queued ${this.pendingLevelUps}` : ''}`);
    const hpRatio = this.playerMaxHp ? Phaser.Math.Clamp(this.playerHp / this.playerMaxHp, 0, 1) : 0;
    this.healthFill.setSize(265 * hpRatio, 10);
    this.healthHud.setText(`生命 ${Math.ceil(this.playerHp)} / ${this.playerMaxHp}`);
    this.survivalStatsHud.setText(`防禦 ${Math.round(this.defenseReduction * 100)}%　·　回復 ${this.regenPerSecond.toFixed(1)}/秒　·　吸取 ${Math.round(this.essencePickupRange)}`);
    const secondsLeft = Math.max(0, Math.ceil((WAVE_DURATION_MS - this.waveElapsedMs) / 1000));
    this.timerHud.setText(`${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`);
    this.phaseHud.setText(this.phase === 'shop' ? '\u6ce2\u9593\u5546\u5e97' : this.phase === 'intermission' ? '\u6ce2\u6b21\u7d50\u7b97' : this.phase === 'boss' ? `\u7b2c ${this.wave} / ${TOTAL_WAVES} \u6ce2 \u00b7 \u9996\u9818\u6230` : `\u7b2c ${this.wave} / ${TOTAL_WAVES} \u6ce2`);
    this.progressHud.setText(`\u5f48\u5e55 ${this.projectileCount} \u767c\u3000\u00b7\u3000\u5438\u53d6\u7bc4\u570d ${Math.round(this.essencePickupRange)}`);
    this.killHud.setText(`\u64ca\u6bba ${this.kills}\u3000\u00b7\u3000\u68ee\u6797\u7cbe\u83ef ${this.shopMaterials}`);
    const cooldown = Math.max(0, this.abilityReadyAt - this.simClock);
    this.abilityHud.setText(cooldown <= 0 ? 'SPACE  羊角環形掃射  可用' : `SPACE  羊角環形掃射  ${Math.ceil(cooldown / 1000)}s`);
    this.helpHud.setText(this.reducedShake ? 'WASD 移動  ·  V 已降低震動' : 'WASD 移動  ·  V 降低畫面震動');
    if (this.boss?.active) {
      this.bossNameHud.setText(this.boss.kind === 'miniboss' ? '狼人小首領' : '狼人首領');
      this.bossHud.setVisible(true);
      this.bossFill.setSize(250 * Phaser.Math.Clamp(this.boss.hp / this.boss.maxHp, 0, 1), 10);
    }
  }

  drawActors() {
    const graphics = this.actorsArt;
    graphics.clear();
    const actors = [this.player, ...this.enemies.getChildren(), ...this.essenceOrbs.getChildren(), ...this.projectiles.getChildren(), ...this.playerProjectiles.getChildren()]
      .filter((actor) => actor.active)
      .sort((a, b) => a.y - b.y);

    for (const actor of actors) {
      if (actor === this.player) this.drawSheepHero(graphics, actor);
      else if (actor.visualType === 'essence') this.drawEssence(graphics, actor);
      else if (actor.visualType === 'arrow') this.drawArrow(graphics, actor);
      else if (actor.visualType === 'bossBolt') this.drawBossBolt(graphics, actor);
      else if (actor.visualType === 'playerBullet') this.drawPlayerBullet(graphics, actor);
      else this.drawWolf(graphics, actor);
    }

    const effects = this.effectArt;
    effects.clear();
    for (const ring of this.rings) {
      const progress = ring.age / ring.duration;
      effects.lineStyle(4 - progress * 2, ring.color, 0.82 * (1 - progress));
      effects.strokeCircle(ring.x, ring.y, ring.maxRadius * progress);
      if (ring.color === 0xe56e4d) {
        effects.lineStyle(2, 0xf6be8e, 0.74 * (1 - progress));
        effects.strokeCircle(ring.x, ring.y, Math.max(12, ring.maxRadius * (0.4 + progress * 0.6)));
      }
    }
    for (const slash of this.slashEffects) {
      const progress = slash.age / slash.duration;
      if (slash.style === 'crescent') this.drawCrescentSlash(effects, slash, 1 - progress);
      else this.drawSwordEnergy(effects, slash.x, slash.y, slash.directionX, slash.directionY, slash.range, slash.color, 1 - progress);
    }
    for (const particle of this.particles) {
      const alpha = 1 - particle.age / particle.duration;
      effects.fillStyle(particle.color, alpha);
      effects.fillCircle(particle.x, particle.y, particle.radius * (0.65 + alpha * 0.55));
    }
    for (const boss of this.enemies.getChildren()) {
      if (boss.active && (boss.kind === 'boss' || boss.kind === 'miniboss') && boss.slamState === 'charging') {
        const pulse = 0.88 + Math.sin(this.simClock / 80) * 0.08;
        const slamRadius = boss.kind === 'miniboss' ? BALANCE.bosses.miniBoss.slamRadius : BALANCE.bosses.finalBoss.slamRadius;
        effects.lineStyle(4, 0xe87555, 0.76);
        effects.strokeCircle(boss.slamX, boss.slamY, slamRadius * pulse);
        effects.lineStyle(1, 0xf3c184, 0.56);
        effects.strokeCircle(boss.slamX, boss.slamY, slamRadius * 0.65 * pulse);
      }
      if (boss.active && boss.kind === 'boss' && boss.rangedState === 'charging') {
        for (let offset = -1; offset <= 1; offset += 1) {
          const angle = boss.rangedAngle + offset * 0.17;
          effects.lineStyle(offset === 0 ? 4 : 2, 0xff625f, offset === 0 ? 0.82 : 0.5).beginPath();
          effects.moveTo(boss.x, boss.y)
            .lineTo(boss.x + Math.cos(angle) * 650, boss.y + Math.sin(angle) * 650)
            .strokePath();
        }
      }
    }
    for (const enemy of this.enemies.getChildren()) {
      if (enemy.active && (enemy.attackState === 'windup' || enemy.attackState === 'chargeWindup') && enemy.kind !== 'boss') {
        const range = enemy.kind === 'spear'
          ? BALANCE.enemies.spear.attackRange
          : enemy.kind === 'warrior'
            ? BALANCE.enemies.warrior.attackRange
            : Math.min(530, Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y));
        if (enemy.kind === 'warrior' && enemy.attackState === 'windup') {
          const pulse = 0.68 + Math.sin(this.simClock / 70) * 0.12;
          this.drawCrescentSlash(effects, {
            x: enemy.x,
            y: enemy.y,
            directionX: enemy.attackDirectionX,
            directionY: enemy.attackDirectionY,
            range,
            color: 0xff3038,
          }, pulse);
        } else {
          this.drawSwordEnergy(effects, enemy.x, enemy.y, enemy.attackDirectionX, enemy.attackDirectionY, range, 0xff4545, 0.82);
        }
      }
    }
  }

  drawSwordEnergy(g, x, y, directionX, directionY, range, color, alpha) {
    const perpendicularX = -directionY;
    const perpendicularY = directionX;
    const startX = x + directionX * 14;
    const startY = y + directionY * 14;
    const endX = x + directionX * range;
    const endY = y + directionY * range;
    const width = Math.max(10, Math.min(34, range * 0.22));
    g.fillStyle(color, alpha * 0.2)
      .fillTriangle(startX - perpendicularX * 8, startY - perpendicularY * 8, startX + perpendicularX * 8, startY + perpendicularY * 8, endX, endY);
    g.lineStyle(4, color, alpha).beginPath();
    g.moveTo(startX - perpendicularX * 4, startY - perpendicularY * 4)
      .lineTo(endX, endY)
      .lineTo(startX + perpendicularX * 4, startY + perpendicularY * 4)
      .strokePath();
  }

  drawCrescentSlash(g, slash, alpha) {
    const centerAngle = Math.atan2(slash.directionY, slash.directionX);
    const startAngle = centerAngle - 1.08;
    const segments = 14;
    const innerRadius = slash.range * 0.7;
    const outerRadius = slash.range;
    g.fillStyle(slash.color, alpha * 0.8);
    for (let index = 0; index < segments; index += 1) {
      const angleA = startAngle + (2.16 * index) / segments;
      const angleB = startAngle + (2.16 * (index + 1)) / segments;
      const outerAx = slash.x + Math.cos(angleA) * outerRadius;
      const outerAy = slash.y + Math.sin(angleA) * outerRadius;
      const outerBx = slash.x + Math.cos(angleB) * outerRadius;
      const outerBy = slash.y + Math.sin(angleB) * outerRadius;
      const innerAx = slash.x + Math.cos(angleA) * innerRadius;
      const innerAy = slash.y + Math.sin(angleA) * innerRadius;
      const innerBx = slash.x + Math.cos(angleB) * innerRadius;
      const innerBy = slash.y + Math.sin(angleB) * innerRadius;
      g.fillTriangle(outerAx, outerAy, outerBx, outerBy, innerAx, innerAy);
      g.fillTriangle(outerBx, outerBy, innerBx, innerBy, innerAx, innerAy);
    }
  }

  drawSheepHero(g, hero) {
    const x = hero.x;
    const y = hero.y;
    const invuln = this.invulnerabilityFrames > 0;
    const bodyColor = 0xefe1bc;

    g.fillStyle(0x102119, 0.28).fillEllipse(x, y + 20, 45, 19);
    const puffs = [[-15, -8], [-8, -17], [5, -18], [16, -8], [17, 6], [7, 15], [-8, 15], [-18, 5]];
    for (const [px, py] of puffs) {
      g.fillStyle(bodyColor, 1).fillCircle(x + px, y + py, 11);
    }
    g.fillStyle(bodyColor, 1).fillEllipse(x, y + 2, 37, 43);
    g.fillStyle(0xd49d72, 1).fillEllipse(x + 3, y + 3, 20, 25);
    g.fillStyle(0xc79369, 1).fillTriangle(x - 12, y - 12, x - 31, y - 20, x - 20, y + 1);
    g.fillStyle(0xc79369, 1).fillTriangle(x + 12, y - 12, x + 30, y - 20, x + 21, y + 1);
    g.lineStyle(5, 0x987248, 1).beginPath();
    g.moveTo(x - 12, y - 20).lineTo(x - 20, y - 31).lineTo(x - 18, y - 39);
    g.moveTo(x + 12, y - 20).lineTo(x + 20, y - 31).lineTo(x + 18, y - 39);
    g.strokePath();
    g.fillStyle(0x342a25, 1).fillCircle(x - 3, y + 1, 2.1).fillCircle(x + 10, y + 1, 2.1);
    g.fillStyle(0x694539, 1).fillEllipse(x + 4, y + 10, 8, 5);
    g.lineStyle(2, 0xfbf1d6, 0.85).strokeEllipse(x, y + 1, 42, 49);
    if (invuln) {
      g.lineStyle(3, 0xf5c66f, 0.82).strokeEllipse(x, y + 1, 50, 57);
    }
    if (hero.shotFlashUntil > this.simClock) {
      const aimX = hero.aimX ?? 1;
      const aimY = hero.aimY ?? 0;
      g.fillStyle(0xffdf91, 0.28).fillCircle(x + aimX * 34, y + aimY * 34, 12);
      g.fillStyle(0xfff3c8, 0.9).fillCircle(x + aimX * 34, y + aimY * 34, 5);
    }
  }

  drawWolf(g, wolf) {
    const x = wolf.x;
    const y = wolf.y;
    const finalBoss = wolf.kind === 'boss';
    const miniBoss = wolf.kind === 'miniboss';
    const boss = finalBoss || miniBoss;
    const scale = finalBoss ? 1.8 : miniBoss ? 1.35 : 1;
    const radius = (finalBoss ? 34 : miniBoss ? 27 : wolf.kind === 'archer' ? 17 : wolf.kind === 'warrior' ? 21 : 19) * scale;
    const flash = this.simClock < wolf.flashUntil;
    const fur = flash ? 0xffe9c5 : finalBoss ? 0x41343a : miniBoss ? 0x704947 : wolf.kind === 'archer' ? 0x55624c : wolf.kind === 'warrior' ? 0x785044 : 0x67614a;

    const auraColor = finalBoss ? 0xd34d52 : miniBoss ? 0x8cc45d : 0x101b14;
    if (boss) {
      const pulse = 1 + Math.sin(this.simClock / (finalBoss ? 150 : 220)) * 0.06;
      g.lineStyle(finalBoss ? 4 : 3, auraColor, finalBoss ? 0.7 : 0.56)
        .strokeCircle(x, y + radius * 0.28, radius * 1.46 * pulse);
      g.lineStyle(1.5, finalBoss ? 0xffc56f : 0xc6df83, 0.6)
        .strokeCircle(x, y + radius * 0.28, radius * 1.22 / pulse);
    }
    g.fillStyle(0x101b14, 0.32).fillEllipse(x + 1, y + radius * 0.62, radius * 2.1, radius * 0.78);
    g.fillStyle(fur, 1).fillEllipse(x, y, radius * 1.82, radius * 1.86);
    g.fillStyle(finalBoss ? 0x58434a : miniBoss ? 0x88604f : 0x776e53, 1)
      .fillTriangle(x - radius * 0.66, y - radius * 0.35, x - radius * 0.73, y - radius * 1.36, x - radius * 0.05, y - radius * 0.74)
      .fillTriangle(x + radius * 0.66, y - radius * 0.35, x + radius * 0.73, y - radius * 1.36, x + radius * 0.05, y - radius * 0.74);
    g.fillStyle(boss ? 0xb9694f : 0xd69b78, 1).fillEllipse(x + radius * 0.35, y + radius * 0.22, radius * 0.75, radius * 0.5);
    g.fillStyle(0xd8b277, 1)
      .fillCircle(x - radius * 0.32, y - radius * 0.08, Math.max(2, radius * 0.095))
      .fillCircle(x + radius * 0.36, y - radius * 0.08, Math.max(2, radius * 0.095));

    if (miniBoss) {
      // Moss antlers and bright shoulder guards make the elite readable among regular wolves.
      g.lineStyle(5, 0xc6d982, 1).beginPath()
        .moveTo(x - radius * 0.62, y - radius * 0.56).lineTo(x - radius * 1.02, y - radius * 1.1)
        .lineTo(x - radius * 1.36, y - radius * 1.16)
        .moveTo(x - radius * 1.02, y - radius * 1.1).lineTo(x - radius * 0.94, y - radius * 1.48)
        .moveTo(x + radius * 0.62, y - radius * 0.56).lineTo(x + radius * 1.02, y - radius * 1.1)
        .lineTo(x + radius * 1.36, y - radius * 1.16)
        .moveTo(x + radius * 1.02, y - radius * 1.1).lineTo(x + radius * 0.94, y - radius * 1.48)
        .strokePath();
      g.fillStyle(0xd7e895, 1)
        .fillCircle(x - radius * 1.36, y - radius * 1.16, radius * 0.11)
        .fillCircle(x + radius * 1.36, y - radius * 1.16, radius * 0.11);
      g.fillStyle(0xb4cb68, 1)
        .fillTriangle(x - radius * 1.38, y + radius * 0.12, x - radius * 0.8, y - radius * 0.36, x - radius * 0.8, y + radius * 0.55)
        .fillTriangle(x + radius * 1.38, y + radius * 0.12, x + radius * 0.8, y - radius * 0.36, x + radius * 0.8, y + radius * 0.55);
    } else if (finalBoss) {
      // The warlord's ember horns and dark red pauldrons distinguish the final encounter.
      g.lineStyle(9, 0x201a20, 1).beginPath()
        .moveTo(x - radius * 0.55, y - radius * 0.64).lineTo(x - radius * 1.2, y - radius * 1.08).lineTo(x - radius * 1.5, y - radius * 1.62)
        .moveTo(x + radius * 0.55, y - radius * 0.64).lineTo(x + radius * 1.2, y - radius * 1.08).lineTo(x + radius * 1.5, y - radius * 1.62)
        .strokePath();
      g.lineStyle(4, 0xe56d55, 1).beginPath()
        .moveTo(x - radius * 1.19, y - radius * 1.08).lineTo(x - radius * 1.5, y - radius * 1.62)
        .moveTo(x + radius * 1.19, y - radius * 1.08).lineTo(x + radius * 1.5, y - radius * 1.62)
        .strokePath();
      g.fillStyle(0x772f3a, 1)
        .fillTriangle(x - radius * 1.58, y + radius * 0.08, x - radius * 0.88, y - radius * 0.4, x - radius * 0.86, y + radius * 0.58)
        .fillTriangle(x + radius * 1.58, y + radius * 0.08, x + radius * 0.88, y - radius * 0.4, x + radius * 0.86, y + radius * 0.58);
      g.lineStyle(3, 0xffc56f, 0.95).beginPath()
        .moveTo(x - radius * 1.38, y + radius * 0.15).lineTo(x - radius * 0.94, y - radius * 0.2)
        .moveTo(x + radius * 1.38, y + radius * 0.15).lineTo(x + radius * 0.94, y - radius * 0.2)
        .strokePath();
    }

    if (wolf.kind === 'spear') {
      g.lineStyle(boss ? 7 : 3, boss ? 0x9f7651 : 0xc3a36d, 1).beginPath();
      g.moveTo(x + radius * 0.38, y + radius * 0.08).lineTo(x + radius * 1.45, y - radius * 0.62);
      g.strokePath();
      g.fillStyle(0xd3c49d, 1).fillTriangle(x + radius * 1.56, y - radius * 0.72, x + radius * 1.28, y - radius * 0.61, x + radius * 1.45, y - radius * 0.43);
    } else if (wolf.kind === 'archer') {
      g.lineStyle(2.5, 0xc5b783, 0.9).beginPath();
      g.moveTo(x + radius * 0.7, y - radius * 0.55).lineTo(x + radius * 1.08, y).lineTo(x + radius * 0.7, y + radius * 0.55);
      g.strokePath();
    } else if (wolf.kind === 'warrior') {
      const fx = wolf.facingX ?? 1;
      const fy = wolf.facingY ?? 0;
      const px = -fy;
      const py = fx;
      const hiltX = x + fx * radius * 0.4;
      const hiltY = y + fy * radius * 0.4;
      const bladeBaseX = x + fx * radius * 0.72;
      const bladeBaseY = y + fy * radius * 0.72;
      const bladeMidX = x + fx * radius * 1.38;
      const bladeMidY = y + fy * radius * 1.38;
      const bladeTipX = x + fx * radius * 1.8;
      const bladeTipY = y + fy * radius * 1.8;
      g.lineStyle(5, 0x805b3b, 1).beginPath()
        .moveTo(hiltX - px * radius * 0.18, hiltY - py * radius * 0.18)
        .lineTo(hiltX + px * radius * 0.18, hiltY + py * radius * 0.18)
        .strokePath();
      g.lineStyle(5, 0x9a7048, 1).beginPath()
        .moveTo(x + fx * radius * 0.16, y + fy * radius * 0.16)
        .lineTo(hiltX, hiltY).strokePath();
      g.fillStyle(0xe1e4e7, 1).fillTriangle(
        bladeBaseX + px * radius * 0.13, bladeBaseY + py * radius * 0.13,
        bladeMidX + px * radius * 0.1, bladeMidY + py * radius * 0.1,
        bladeTipX, bladeTipY,
      ).fillTriangle(
        bladeTipX, bladeTipY,
        bladeMidX - px * radius * 0.1, bladeMidY - py * radius * 0.1,
        bladeBaseX - px * radius * 0.13, bladeBaseY - py * radius * 0.13,
      );
    } else {
      g.fillStyle(0x976750, 1).fillTriangle(x - radius * 0.5, y - radius * 0.88, x - radius * 0.1, y - radius * 1.45, x + radius * 0.08, y - radius * 0.7);
      g.lineStyle(3, 0xb07a5b, 0.8).beginPath().moveTo(x - radius * 0.55, y + radius * 0.1).lineTo(x + radius * 0.55, y + radius * 0.1).strokePath();
    }

    if (boss || wolf.hp < wolf.maxHp) {
      const barWidth = finalBoss ? 86 : miniBoss ? 70 : 38;
      const barY = y - radius * 1.48;
      g.fillStyle(0x211d1b, 0.8).fillRoundedRect(x - barWidth / 2, barY, barWidth, 5, 2);
      g.fillStyle(boss ? 0xc8614e : 0xa5bc72, 1).fillRoundedRect(x - barWidth / 2, barY, barWidth * Math.max(0, wolf.hp / wolf.maxHp), 5, 2);
    }
  }

  drawEssence(g, orb) {
    const pulse = 1 + Math.sin(this.simClock / 130 + orb.x) * 0.12;
    g.fillStyle(0x42a9ff, 0.24).fillCircle(orb.x, orb.y, 18 * pulse);
    g.fillStyle(0x63c7ff, 1).fillCircle(orb.x, orb.y, 7 * pulse);
    g.fillStyle(0xdff8ff, 0.95).fillCircle(orb.x - 2, orb.y - 2, 2.4);
  }

  drawArrow(g, arrow) {
    const vx = arrow.body.velocity.x;
    const vy = arrow.body.velocity.y;
    const len = Math.hypot(vx, vy) || 1;
    const dx = vx / len;
    const dy = vy / len;
    const perpendicularX = -dy;
    const perpendicularY = dx;
    g.lineStyle(6, 0xffffff, 0.2).beginPath();
    g.moveTo(arrow.x - dx * 22, arrow.y - dy * 22).lineTo(arrow.x + dx * 5, arrow.y + dy * 5).strokePath();
    g.lineStyle(3, 0xffffff, 1).beginPath();
    g.moveTo(arrow.x - dx * 15, arrow.y - dy * 15).lineTo(arrow.x + dx * 8, arrow.y + dy * 8).strokePath();
    g.fillStyle(0xffffff, 1).fillTriangle(
      arrow.x + dx * 17,
      arrow.y + dy * 17,
      arrow.x + dx * 6 + perpendicularX * 5,
      arrow.y + dy * 6 + perpendicularY * 5,
      arrow.x + dx * 6 - perpendicularX * 5,
      arrow.y + dy * 6 - perpendicularY * 5,
    );
    g.lineStyle(2, 0xffffff, 0.9).beginPath();
    g.moveTo(arrow.x - dx * 12, arrow.y - dy * 12)
      .lineTo(arrow.x - dx * 17 + perpendicularX * 5, arrow.y - dy * 17 + perpendicularY * 5)
      .moveTo(arrow.x - dx * 12, arrow.y - dy * 12)
      .lineTo(arrow.x - dx * 17 - perpendicularX * 5, arrow.y - dy * 17 - perpendicularY * 5)
      .strokePath();
  }

  drawBossBolt(g, bolt) {
    const dx = bolt.directionX;
    const dy = bolt.directionY;
    const color = bolt.visualColor;
    g.lineStyle(8, color, 0.28).beginPath()
      .moveTo(bolt.x - dx * 24, bolt.y - dy * 24)
      .lineTo(bolt.x, bolt.y)
      .strokePath();
    g.fillStyle(color, 0.25).fillCircle(bolt.x, bolt.y, 16);
    g.fillStyle(color, 1).fillCircle(bolt.x, bolt.y, 8);
    g.fillStyle(0xffd8c8, 0.95).fillCircle(bolt.x - dx * 2, bolt.y - dy * 2, 3);
  }

  drawPlayerBullet(g, bullet) {
    const dx = bullet.directionX;
    const dy = bullet.directionY;
    const color = bullet.visualColor;
    g.lineStyle(5, color, 0.25).beginPath()
      .moveTo(bullet.x - dx * 16, bullet.y - dy * 16)
      .lineTo(bullet.x, bullet.y)
      .strokePath();
    g.fillStyle(color, 0.24).fillCircle(bullet.x, bullet.y, 11);
    g.fillStyle(color, 1).fillCircle(bullet.x, bullet.y, 5.5);
    g.fillStyle(0xffffff, 0.9).fillCircle(bullet.x - dx * 1.5, bullet.y - dy * 1.5, 2.2);
  }

  finishGame(won) {
    if (this.finished) return;
    this.finished = true;
    this.physics.pause();
    const centerX = VIEW.width / 2;
    const centerY = VIEW.height / 2;
    this.overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(350);
    const shade = this.add.rectangle(centerX, centerY, VIEW.width, VIEW.height, 0x07120c, 0.82);
    const panel = this.add.rectangle(centerX, centerY, 520, 300, 0x172b1e, 0.98).setStrokeStyle(2, won ? 0xcdb474 : 0xa96858, 0.68);
    const title = this.add.text(centerX, centerY - 72, won ? '秘林守護成功' : '秘林失守', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '34px', color: won ? '#efd99d' : '#e99a7e', fontStyle: '700',
    }).setOrigin(0.5);
    const summary = this.add.text(centerX, centerY - 18, `擊退狼人 ${this.kills} 隻　·　抵達 Lv.${this.level}`, {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '17px', color: '#c9d7b7',
    }).setOrigin(0.5);
    const button = this.add.rectangle(centerX, centerY + 78, 194, 52, 0x527447, 1)
      .setStrokeStyle(1, 0xd2c58d, 0.68)
      .setInteractive({ useHandCursor: true });
    const buttonText = this.add.text(centerX, centerY + 78, '重新開始  (R)', {
      fontFamily: '"Segoe UI", "Noto Sans TC", sans-serif', fontSize: '17px', color: '#fff3d7', fontStyle: '700',
    }).setOrigin(0.5);
    button.on('pointerover', () => button.setFillStyle(0x688d57, 1));
    button.on('pointerout', () => button.setFillStyle(0x527447, 1));
    button.on('pointerdown', () => this.scene.restart());
    this.overlay.add([shade, panel, title, summary, button, buttonText]);
    this.cameraShake(won ? 0.003 : 0.004);
  }
}
