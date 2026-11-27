import Phaser from 'phaser';
import { ConceptArtScene } from './game/ConceptArtScene.js';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'concept',
  width: 1440,
  height: 960,
  backgroundColor: '#10241b',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [ConceptArtScene],
});
