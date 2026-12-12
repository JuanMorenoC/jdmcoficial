import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { GeneticAlgorithm } from './genetic-algorithm';
import { NeuralNetwork } from './neural-network';

// ------------------------------------------------------------ Parámetros del juego
const W = 960;
const H = 560;
const POPULATION = 60;
const FOOD_COUNT = 45;
const POISON_COUNT = 18;
const MAX_TICKS = 1500; // duración máxima de una generación
const START_ENERGY = 100;
const MAX_ENERGY = 150;
const FOOD_GAIN = 45;
const POISON_LOSS = 40;
const VISION = 320;
const MAX_TURN = 0.15; // rad por tick
const MIN_SPEED = 0.8;
const MAX_SPEED = 3.2;
const AGENT_R = 7;
const ITEM_R = 5;
const EAT_DIST = 12;

interface Vec {
  x: number;
  y: number;
}

interface Sensed {
  index: number;
  dx: number;
  dy: number;
  dist: number;
}

interface Agent {
  brain: NeuralNetwork;
  x: number;
  y: number;
  angle: number;
  energy: number;
  age: number;
  food: number;
  poison: number;
  alive: boolean;
  fitness: number;
  senseFood: Sensed | null;
  sensePoison: Sensed | null;
}

export interface Hud {
  generation: number;
  alive: number;
  total: number;
  progress: number;
  lastBest: number;
  lastAvg: number;
  bestEver: number;
  lastBestFood: number;
}

const wrapDelta = (d: number, size: number): number =>
  d > size / 2 ? d - size : d < -size / 2 ? d + size : d;

const wrapPos = (v: number, size: number): number => ((v % size) + size) % size;

const angleDiff = (target: number, current: number): number => {
  let d = target - current;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};

const rand = (max: number): number => Math.random() * max;

@Component({
  selector: 'app-neuroevolution',
  standalone: false,
  templateUrl: './neuroevolution.component.html',
  styleUrls: ['./neuroevolution.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeuroevolutionComponent implements AfterViewInit, OnDestroy {
  @ViewChild('arena', { static: true })
  arenaRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('chart', { static: true })
  chartRef!: ElementRef<HTMLCanvasElement>;

  running = true;
  speed = 1;
  showSensors = true;
  readonly speeds = [1, 2, 5, 20];

  hud: Hud = {
    generation: 1,
    alive: POPULATION,
    total: POPULATION,
    progress: 0,
    lastBest: 0,
    lastAvg: 0,
    bestEver: 0,
    lastBestFood: 0,
  };

  private ctx!: CanvasRenderingContext2D;
  private chartCtx!: CanvasRenderingContext2D;
  private ga = this.createGA();
  private agents: Agent[] = [];
  private food: Vec[] = [];
  private poison: Vec[] = [];
  private ticks = 0;
  private frame = 0;
  private frameId = 0;
  private bestEver = 0;
  private lastBestFood = 0;

  constructor(
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
  ) {}

  ngAfterViewInit(): void {
    this.ctx = this.arenaRef.nativeElement.getContext('2d')!;
    this.chartCtx = this.chartRef.nativeElement.getContext('2d')!;
    this.startGeneration();
    this.draw();
    this.drawChart();
    this.zone.runOutsideAngular(() => this.loop());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frameId);
  }

  // ---------------------------------------------------------------- Controles

  toggleRun(): void {
    this.running = !this.running;
    cancelAnimationFrame(this.frameId);
    if (this.running) {
      this.zone.runOutsideAngular(() => this.loop());
    }
  }

  setSpeed(s: number): void {
    this.speed = s;
  }

  toggleSensors(): void {
    this.showSensors = !this.showSensors;
    if (!this.running) this.draw();
  }

  reset(): void {
    cancelAnimationFrame(this.frameId);
    this.ga = this.createGA();
    this.bestEver = 0;
    this.lastBestFood = 0;
    this.hud = {
      ...this.hud,
      lastBest: 0,
      lastAvg: 0,
      bestEver: 0,
      lastBestFood: 0,
    };
    this.startGeneration();
    this.draw();
    this.drawChart();
    this.publishHud();
    if (this.running) this.zone.runOutsideAngular(() => this.loop());
  }

  // ---------------------------------------------------------------- Bucle principal

  private loop = (): void => {
    if (!this.running) return;
    for (let i = 0; i < this.speed; i++) this.step();
    this.draw();
    if (++this.frame % 8 === 0) this.publishHud();
    this.frameId = requestAnimationFrame(this.loop);
  };

  private publishHud(): void {
    const alive = this.agents.filter((a) => a.alive).length;
    this.zone.run(() => {
      this.hud = {
        ...this.hud,
        generation: this.ga.generation,
        alive,
        total: this.agents.length,
        progress: (this.ticks / MAX_TICKS) * 100,
        bestEver: this.bestEver,
        lastBestFood: this.lastBestFood,
      };
      this.cdr.markForCheck();
    });
  }

  // ---------------------------------------------------------------- Simulación

  private createGA(): GeneticAlgorithm {
    return new GeneticAlgorithm({
      layerSizes: [5, 8, 6, 2],
      hiddenActivation: 'tanh',
      outputActivation: 'tanh',
      populationSize: POPULATION,
      selection: 'tournament',
      tournamentSize: 4,
      crossover: 'uniform',
      mutationRate: 0.1,
      mutationStrength: 0.4,
      eliteCount: 3,
    });
  }

  private startGeneration(): void {
    this.ticks = 0;
    this.food = Array.from({ length: FOOD_COUNT }, () => ({
      x: rand(W),
      y: rand(H),
    }));
    this.poison = Array.from({ length: POISON_COUNT }, () => ({
      x: rand(W),
      y: rand(H),
    }));
    this.agents = this.ga.population.map((ind) => ({
      brain: ind.brain,
      x: rand(W),
      y: rand(H),
      angle: rand(Math.PI * 2),
      energy: START_ENERGY,
      age: 0,
      food: 0,
      poison: 0,
      alive: true,
      fitness: 0,
      senseFood: null,
      sensePoison: null,
    }));
  }

  private nearest(a: Agent, items: Vec[]): Sensed | null {
    let best: Sensed | null = null;
    let bestD2 = VISION * VISION;
    for (let i = 0; i < items.length; i++) {
      const dx = wrapDelta(items[i].x - a.x, W);
      const dy = wrapDelta(items[i].y - a.y, H);
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { index: i, dx, dy, dist: Math.sqrt(d2) };
      }
    }
    return best;
  }

  private encode(s: Sensed | null, a: Agent): [number, number] {
    if (!s) return [0, 0];
    const rel = angleDiff(Math.atan2(s.dy, s.dx), a.angle) / Math.PI; // [-1, 1]
    const prox = 1 - s.dist / VISION; // 0 lejos, 1 encima
    return [rel, prox];
  }

  private step(): void {
    this.ticks++;
    let anyAlive = false;

    for (const a of this.agents) {
      if (!a.alive) continue;

      // 1) Percepción
      a.senseFood = this.nearest(a, this.food);
      a.sensePoison = this.nearest(a, this.poison);
      const [fa, fp] = this.encode(a.senseFood, a);
      const [pa, pp] = this.encode(a.sensePoison, a);
      const inputs = [fa, fp, pa, pp, a.energy / MAX_ENERGY];

      // 2) Decisión (la red neuronal "piensa")
      const out = a.brain.predict(inputs);
      const speed = MIN_SPEED + ((out[1] + 1) / 2) * (MAX_SPEED - MIN_SPEED);
      a.angle += out[0] * MAX_TURN;

      // 3) Movimiento
      a.x = wrapPos(a.x + Math.cos(a.angle) * speed, W);
      a.y = wrapPos(a.y + Math.sin(a.angle) * speed, H);
      a.energy -= 0.12 + speed * 0.03;

      // 4) Interacción con el mundo
      if (a.senseFood && this.touches(a, this.food[a.senseFood.index])) {
        a.energy = Math.min(MAX_ENERGY, a.energy + FOOD_GAIN);
        a.food++;
        this.food[a.senseFood.index] = { x: rand(W), y: rand(H) };
      }
      if (a.sensePoison && this.touches(a, this.poison[a.sensePoison.index])) {
        a.energy -= POISON_LOSS;
        a.poison++;
        this.poison[a.sensePoison.index] = { x: rand(W), y: rand(H) };
      }

      a.age++;
      a.fitness = a.food * 100 - a.poison * 40 + a.age * 0.05;
      if (a.energy <= 0) a.alive = false;
      else anyAlive = true;
    }

    if (!anyAlive || this.ticks >= MAX_TICKS) this.endGeneration();
  }

  private touches(a: Agent, item: Vec): boolean {
    const dx = wrapDelta(item.x - a.x, W);
    const dy = wrapDelta(item.y - a.y, H);
    return dx * dx + dy * dy < EAT_DIST * EAT_DIST;
  }

  private endGeneration(): void {
    this.ga.population.forEach(
      (ind, i) => (ind.fitness = this.agents[i].fitness),
    );
    const stats = this.ga.getStats();
    this.bestEver = Math.max(this.bestEver, stats.bestFitness);
    this.lastBestFood = Math.max(...this.agents.map((a) => a.food));
    this.hud = {
      ...this.hud,
      lastBest: stats.bestFitness,
      lastAvg: stats.averageFitness,
    };

    this.ga.evolve();
    this.startGeneration();
    this.drawChart();
    this.publishHud();
  }

  // ---------------------------------------------------------------- Render

  private draw(): void {
    const ctx = this.ctx;

    // Fondo y cuadrícula
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(148,163,184,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 40) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();

    // Comida
    for (const f of this.food) {
      ctx.fillStyle = 'rgba(34,197,94,0.18)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, ITEM_R * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(f.x, f.y, ITEM_R, 0, Math.PI * 2);
      ctx.fill();
    }

    // Veneno
    for (const p of this.poison) {
      ctx.fillStyle = 'rgba(239,68,68,0.18)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, ITEM_R * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(p.x, p.y, ITEM_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x - 3, p.y - 3);
      ctx.lineTo(p.x + 3, p.y + 3);
      ctx.moveTo(p.x + 3, p.y - 3);
      ctx.lineTo(p.x - 3, p.y + 3);
      ctx.stroke();
    }

    // Líder actual
    let leader: Agent | null = null;
    for (const a of this.agents) {
      if (a.alive && (!leader || a.fitness > leader.fitness)) leader = a;
    }

    // Agentes
    for (const a of this.agents) {
      if (!a.alive || a === leader) continue;
      const hue = Math.round((a.energy / MAX_ENERGY) * 120);
      this.drawAgent(a, `hsl(${hue}, 85%, 60%)`, 1);
    }
    if (leader) {
      if (this.showSensors) this.drawSensors(leader);
      this.drawAgent(leader, '#fbbf24', 1.5, '#ffffff');
    }
  }

  private drawAgent(
    a: Agent,
    color: string,
    scale: number,
    stroke?: string,
  ): void {
    const ctx = this.ctx;
    const r = AGENT_R * scale;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(-r, r * 0.8);
    ctx.lineTo(-r * 0.5, 0);
    ctx.lineTo(-r, -r * 0.8);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSensors(a: Agent): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineWidth = 1;

    // Radio de visión
    ctx.strokeStyle = 'rgba(251,191,36,0.25)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(a.x, a.y, VISION, 0, Math.PI * 2);
    ctx.stroke();

    // Líneas hacia comida y veneno detectados
    ctx.setLineDash([]);
    if (a.senseFood) {
      ctx.strokeStyle = 'rgba(34,197,94,0.8)';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + a.senseFood.dx, a.y + a.senseFood.dy);
      ctx.stroke();
    }
    if (a.sensePoison) {
      ctx.strokeStyle = 'rgba(239,68,68,0.8)';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + a.sensePoison.dx, a.y + a.sensePoison.dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawChart(): void {
    const ctx = this.chartCtx;
    const cw = this.chartRef.nativeElement.width;
    const ch = this.chartRef.nativeElement.height;
    const pad = 28;
    const hist = this.ga.history;

    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';

    if (hist.length < 2) {
      ctx.fillText('La gráfica aparece tras 2 generaciones…', pad, ch / 2);
      return;
    }

    let min = Infinity;
    let max = -Infinity;
    for (const h of hist) {
      min = Math.min(min, h.averageFitness, h.bestFitness);
      max = Math.max(max, h.averageFitness, h.bestFitness);
    }
    if (max === min) max = min + 1;

    const x = (i: number) => pad + (i / (hist.length - 1)) * (cw - pad * 2);
    const y = (v: number) =>
      ch - pad - ((v - min) / (max - min)) * (ch - pad * 2);

    const line = (color: string, get: (i: number) => number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      hist.forEach((_, i) =>
        i === 0 ? ctx.moveTo(x(i), y(get(i))) : ctx.lineTo(x(i), y(get(i))),
      );
      ctx.stroke();
    };
    line('#fbbf24', (i) => hist[i].bestFitness);
    line('#38bdf8', (i) => hist[i].averageFitness);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${Math.round(max)}`, 4, pad);
    ctx.fillText(`${Math.round(min)}`, 4, ch - pad);
    ctx.fillText(`Generaciones: ${hist.length}`, cw - 120, 16);
  }
}
