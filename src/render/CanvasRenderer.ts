import { Body } from "../engine/core/Body";
import { PointField } from "../engine/core/Force";
import type { Boid } from "../experiments/emergence";
import type { PendulumBob } from "../experiments/pendulum";

export interface RenderOptions {
  showGrid: boolean;
  showFields: boolean;
  cellSize?: number;
  activeCells?: { x: number; y: number; count: number }[];
  worldOffset?: { x: number; y: number };
}

const FIELD_COLORS: Record<string, string> = {
  attractor: "rgba(143, 211, 199, 0.55)",
  repulsor: "rgba(232, 180, 188, 0.55)",
  vortex: "rgba(201, 184, 255, 0.55)",
  wind: "rgba(244, 213, 141, 0.5)",
};

/**
 * Plain Canvas2D renderer, deliberately kept separate from the
 * simulation classes: nothing in engine/ or experiments/ imports this
 * file, so the simulation can run headless (tests, a future worker)
 * with no rendering dependency at all.
 */
export class CanvasRenderer {
  ctx: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear(): void {
    this.ctx.fillStyle = "#0a0b0d";
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawGrid(cellSize: number, activeCells: { x: number; y: number; count: number }[]): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += cellSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y < this.height; y += cellSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(143, 211, 199, 0.06)";
    for (const cell of activeCells) {
      ctx.fillRect(cell.x * cellSize, cell.y * cellSize, cellSize, cellSize);
    }
    ctx.restore();
  }

  drawFields(fields: PointField[]): void {
    const ctx = this.ctx;
    ctx.save();
    for (const field of fields) {
      const color = FIELD_COLORS[field.type] ?? "rgba(255,255,255,0.4)";
      const gradient = ctx.createRadialGradient(field.position.x, field.position.y, 0, field.position.x, field.position.y, field.radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(field.position.x, field.position.y, field.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(field.position.x, field.position.y, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBodies(bodies: Body[]): void {
    const ctx = this.ctx;
    for (const body of bodies) {
      const speed = body.velocity.length();
      const glow = Math.min(speed / 300, 1);

      if (glow > 0.05) {
        ctx.save();
        ctx.shadowBlur = 12 * glow;
        ctx.shadowColor = body.color;
      }

      ctx.beginPath();
      ctx.fillStyle = body.color;
      ctx.globalAlpha = 0.92;
      ctx.arc(body.position.x, body.position.y, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (glow > 0.05) ctx.restore();
    }
  }

  drawBoids(boids: Boid[]): void {
    const ctx = this.ctx;
    for (const boid of boids) {
      const angle = boid.velocity.angle();
      ctx.save();
      ctx.translate(boid.position.x, boid.position.y);
      ctx.rotate(angle);
      ctx.fillStyle = boid.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, 3);
      ctx.lineTo(-4, -3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawPendulum(pivot: PendulumBob, bob1: PendulumBob, bob2: PendulumBob, trail: PendulumBob[]): void {
    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height / 3;

    if (trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#c9b8ff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i];
        const alpha = i / trail.length;
        ctx.globalAlpha = alpha * 0.5;
        if (i === 0) ctx.moveTo(cx + p.x, cy + p.y);
        else ctx.lineTo(cx + p.x, cy + p.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = "rgba(232,230,223,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + pivot.x, cy + pivot.y);
    ctx.lineTo(cx + bob1.x, cy + bob1.y);
    ctx.lineTo(cx + bob2.x, cy + bob2.y);
    ctx.stroke();

    ctx.fillStyle = "#e8e6df";
    ctx.beginPath();
    ctx.arc(cx + pivot.x, cy + pivot.y, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#8fd3c7";
    ctx.shadowBlur = 10;
    ctx.shadowColor = "#8fd3c7";
    ctx.beginPath();
    ctx.arc(cx + bob1.x, cy + bob1.y, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c9b8ff";
    ctx.shadowColor = "#c9b8ff";
    ctx.beginPath();
    ctx.arc(cx + bob2.x, cy + bob2.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
