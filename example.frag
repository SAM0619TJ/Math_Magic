#ifdef GL_ES
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;

// ========== 噪声 ==========
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  float freq = 1.0;

  for (int i = 0; i < 5; i++) {
    value += amp * noise(p * freq);
    freq *= 2.0;
    amp *= 0.5;
  }

  return value;
}

// ========== SDF ==========
float sdCircle(vec2 p, float r) { return length(p) - r; }
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

void main() {
  vec2 st = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

  // --- 背景：域扭曲的 FBM ---
  vec2 q =
      vec2(fbm(st * 2.0 + 0.1 * u_time), fbm(st * 2.0 + 5.2 + 0.15 * u_time));
  float bg = fbm(st * 3.0 + 3.0 * q);

  // --- 前景：旋转的几何形状 ---
  float angle = u_time * 0.5;
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  vec2 p = rot * st;

  float d1 = sdCircle(p - vec2(0.3, 0.0), 0.2 + 0.05 * sin(u_time * 3.0));
  float d2 = sdBox(p - vec2(-0.3, 0.0), vec2(0.15));

  float geo = min(d1, d2);
  float mask = 1.0 - smoothstep(0.0, fwidth(geo) * 1.5, geo);

  // --- 合成 ---
  vec3 bgColor = mix(vec3(0.05, 0.05, 0.15), vec3(0.3, 0.1, 0.4), bg);
  vec3 fgColor = vec3(0.2, 0.8, 1.0);
  vec3 color = mix(bgColor, fgColor, mask);

  gl_FragColor = vec4(color, 1.0);
}
