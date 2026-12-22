'use strict';
// Utilitários compartilhados
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const rr = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const $ = id => document.getElementById(id);

// Gerador pseudoaleatório com semente (terreno reproduzível)
let _seed = 1;
function srand(s) { _seed = (s >>> 0) || 1; }
function srnd() {
  _seed = (_seed + 0x6D2B79F5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const srr = (a, b) => a + srnd() * (b - a);
// hash determinístico 0..1 de um inteiro
function hash1(n) {
  n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967296;
}

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function mixRGB(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function rgb(c, a = 1, k = 0) {
  return `rgba(${clamp(c[0] + k, 0, 255) | 0},${clamp(c[1] + k, 0, 255) | 0},${clamp(c[2] + k, 0, 255) | 0},${a})`;
}
function ellipse(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0.05, rx), Math.max(0.05, ry), rot, 0, TAU); }
// Tempo curto em minutos e segundos: 00:45.
const mmss=s=>{s=Math.max(0,Math.ceil(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
// Mesma informação em dois tamanhos: a frase inteira no computador e a versão enxuta no celular.
const curto=(pc,cel)=>'<span class="so-pc">'+pc+'</span><span class="so-cel">'+cel+'</span>';
