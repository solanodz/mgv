/**
 * The blocks, drawn by distance: for each pixel a ray walks to the nearest block, and the same
 * distances give its shadow and how much light its neighbors leave it. No mesh and no library.
 * Blocks stand one unit apart on a plane, x to the right and y up; z comes out of it.
 */
export const VERTEX = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec3 uEye, uRight, uUp, uAhead;
uniform float uZoom;
uniform float uLift[36];
uniform vec3 uColor[36];
uniform int uSamples;
out vec4 color;

const float HALF = 0.462;
const float ROUND = 0.14;
const vec3 LIGHT = normalize(vec3(-0.62, 1.05, 0.82));

float block(vec3 p) {
  vec3 q = abs(p) - (HALF - ROUND);
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - ROUND;
}
int cell(ivec2 c) { return (5 - c.y) * 6 + c.x; }

/* Only the four blocks around a point can be the nearest one, if no step is longer than the
   way to the ones beyond them. */
float scene(vec3 p, out ivec2 hit) {
  ivec2 base = ivec2(clamp(floor(p.xy + 2.5), 0.0, 4.0));
  float d = 1e3;
  hit = base;
  for (int i = 0; i < 4; i++) {
    ivec2 c = base + ivec2(i & 1, i >> 1);
    float e = block(p - vec3(vec2(c) - 2.5, uLift[cell(c)]));
    if (e < d) { d = e; hit = c; }
  }
  return d;
}
float far(vec3 p) { ivec2 c; return scene(p, c); }

float shadow(vec3 p) {
  float lit = 1.0, t = 0.03;
  for (int i = 0; i < 22; i++) {
    float d = far(p + LIGHT * t);
    lit = min(lit, 0.5 + 0.5 * d / (0.11 * t + 0.004));
    if (lit <= 0.0 || t > 3.2) break;
    t += clamp(d, 0.03, 0.22);
  }
  lit = clamp(lit, 0.0, 1.0);
  return lit * lit * (3.0 - 2.0 * lit);
}
float open(vec3 p, vec3 n) {
  float shut = 0.0, weight = 1.0;
  for (int i = 1; i <= 5; i++) {
    float h = 0.07 * float(i) * (1.0 + 0.25 * float(i));
    shut += (h - far(p + n * h)) * weight;
    weight *= 0.62;
  }
  return clamp(1.0 - 1.25 * shut, 0.0, 1.0);
}
/* The studio the blocks reflect: a large soft box over the left shoulder, a strip on the right. */
vec3 studio(vec3 r) {
  vec3 sky = mix(vec3(0.10, 0.10, 0.11), vec3(0.62, 0.61, 0.59), smoothstep(-0.6, 1.0, r.y * 0.7 + r.z * 0.4));
  float key = smoothstep(0.72, 0.97, dot(r, normalize(vec3(-0.45, 0.8, 0.75))));
  float strip = smoothstep(0.80, 0.97, dot(r, normalize(vec3(1.0, 0.15, 0.35))));
  return sky + vec3(2.6, 2.52, 2.4) * key + vec3(0.65, 0.7, 0.8) * strip;
}

vec4 look(vec2 at) {
  vec3 dir = normalize(uAhead * uZoom + uRight * at.x + uUp * at.y);
  vec3 inv = 1.0 / dir;
  vec3 low = (vec3(-3.0, -3.0, -0.9) - uEye) * inv, high = (vec3(3.0, 3.0, 1.9) - uEye) * inv;
  vec3 near3 = min(low, high), far3 = max(low, high);
  float t = max(near3.x, max(near3.y, near3.z)), end = min(far3.x, min(far3.y, far3.z));
  if (t > end) return vec4(0.0);

  ivec2 c;
  float d = 1.0;
  for (int i = 0; i < 72; i++) {
    d = scene(uEye + dir * t, c);
    if (d < 0.0015 || t > end) break;
    t += min(d, 0.5);
  }
  if (d > 0.01) return vec4(0.0);

  vec3 p = uEye + dir * t;
  vec3 local = p - vec3(vec2(c) - 2.5, uLift[cell(c)]);
  vec3 n = normalize(sign(local) * max(abs(local) - (HALF - ROUND), 0.0) + 1e-5);
  vec3 albedo = uColor[cell(c)];
  vec3 r = reflect(dir, n);
  float facing = clamp(dot(n, -dir), 0.0, 1.0);

  float ao = open(p + n * 0.004, n);
  /* Light that bounces between blocks keeps their color, so a crease is never plain gray. */
  vec3 a = 2.0404 * albedo - 0.3324, b = -4.7951 * albedo + 0.6417, e = 2.7552 * albedo + 0.6903;
  vec3 soft = max(vec3(ao), ((ao * a + b) * ao + e) * ao);

  float key = clamp(dot(n, LIGHT), 0.0, 1.0);
  if (key > 0.0) key *= shadow(p + n * 0.012);
  vec3 sky = mix(vec3(0.20, 0.20, 0.215), vec3(0.42, 0.425, 0.44), 0.5 + 0.5 * dot(n, normalize(vec3(-0.1, 0.8, 0.6))));
  float side = clamp(dot(n, normalize(vec3(1.0, -0.15, 0.25))), 0.0, 1.0);

  /* The lamp stands near the top left corner, so its light falls off across the board. */
  float near = mix(1.22, 0.74, smoothstep(-4.6, 4.6, p.x - p.y));
  vec3 light = albedo * (key * near * vec3(1.04, 1.0, 0.94) + soft * (sky * mix(1.0, near, 0.5) + side * 0.12));
  float fresnel = 0.035 + 0.45 * pow(1.0 - facing, 5.0);
  light += studio(r) * fresnel * mix(0.25, 1.0, ao);
  return vec4(light, 1.0);
}

void main() {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < uSamples; i++) {
    /* Samples spread evenly over the pixel, however many there are. */
    vec2 j = fract(vec2(0.5) + float(i) * vec2(0.7548776662, 0.5698402910)) - 0.5;
    vec4 s = look((gl_FragCoord.xy + j - 0.5 * uSize) / (0.5 * uSize.y));
    /* Each sample is brought to what a screen shows before they are averaged: smoother edges. */
    /* What is brighter than a screen can show bends toward white instead of being cut. */
    vec3 over = max(s.rgb - 0.7, 0.0);
    s.rgb = min(s.rgb, 0.7) + 0.3 * over / (over + 0.3);
    s.rgb = mix(12.92 * s.rgb, 1.055 * pow(s.rgb, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, s.rgb));
    sum += s;
  }
  sum /= float(uSamples);
  /* A grain finer than one step of color, so soft light never shows bands. */
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  color = vec4(sum.rgb + grain / 255.0 * sum.a, sum.a);
}`;
