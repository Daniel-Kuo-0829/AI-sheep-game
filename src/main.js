import Phaser from 'phaser';
import { ForestSurvivorScene } from './game/ForestSurvivorScene.js';
import './styles.css';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 640,
  backgroundColor: '#10241b',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [ForestSurvivorScene],
});

window.addEventListener('beforeunload', () => game.destroy(true));
