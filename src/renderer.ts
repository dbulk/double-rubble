import type { Game } from './game.ts';
import type { Hold } from './wall.ts';

const JACKETS = ['#e8542f', '#2f9be8'] as const;
const CLIMBER = 0.28; // meters

/** Draws the wall as large as fits the canvas, which is kept at the size it's shown at */
export class Renderer {
  readonly canvas = document.createElement('canvas');
  private readonly context = this.canvas.getContext('2d') as CanvasRenderingContext2D;

  resize (): void {
    const { clientWidth, clientHeight } = this.canvas;
    this.canvas.width = Math.round(clientWidth * devicePixelRatio);
    this.canvas.height = Math.round(clientHeight * devicePixelRatio);
  }

  /** Where on the wall something on the page is, in meters */
  toWall ({ wall }: Game, clientX: number, clientY: number): Hold {
    const box = this.canvas.getBoundingClientRect();
    const scale = Math.min(box.width / wall.width, box.height / wall.height);
    return {
      x: (clientX - box.left - box.width / 2) / scale + wall.width / 2,
      y: wall.height / 2 - (clientY - box.top - box.height / 2) / scale
    };
  }

  /** picked is the hold chosen by key, and drag is where a finger or mouse has got to */
  draw (game: Game, picked?: Hold, drag?: Hold): void {
    const { canvas: { width, height }, context } = this;
    const { wall, climbers, active, climber } = game;
    const scale = Math.min(width / wall.width, height / wall.height);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.setTransform(scale, 0, 0, -scale, width / 2 - wall.width / 2 * scale, height / 2 + wall.height / 2 * scale);
    context.fillStyle = '#4b5157';
    context.fillRect(0, 0, wall.width, wall.height);

    for (const hold of wall.holds) {
      context.fillStyle = game.canReach(hold) ? '#e3e6e8' : '#8b9299';
      context.beginPath();
      if (hold.ledge === true) {
        context.rect(hold.x - 0.9, hold.y - 0.3, 1.8, 0.2);
      } else {
        context.arc(hold.x, hold.y, 0.16, 0, 2 * Math.PI);
      }
      context.fill();
      if (hold === picked) {
        this.ring(hold, 0.32);
      }
    }

    // Side by side when they share a ledge
    const shared = climbers[0] === climbers[1];
    const places = climbers.map(({ x, y }, i) => ({ x: shared ? x + (i === 0 ? -0.4 : 0.4) : x, y }));
    if (drag !== undefined) {
      this.line(climber, drag, '#ffffff80');
    }
    this.line(places[0], places[1], '#ffd23f');
    places.forEach((place, i) => {
      context.fillStyle = JACKETS[i];
      context.beginPath();
      context.arc(place.x, place.y, CLIMBER, 0, 2 * Math.PI);
      context.fill();
      if (i === active) {
        this.ring(place, CLIMBER + 0.1);
      }
    });
  }

  private line (from: Hold, to: Hold, color: string): void {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = 0.07;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
  }

  private ring ({ x, y }: Hold, radius: number): void {
    const { context } = this;
    context.strokeStyle = '#fff';
    context.lineWidth = 0.05;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.stroke();
  }
}
