#ifdef GL_ES
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;

void main() {
  vec2 st = gl_FragCoord.xy / u_resolution;

  // 空间分割：把坐标放大到 10.0，并取小数部分
  vec2 grid = fract(st * 10.0);

  // 制作动态边缘
  float line = smoothstep(0.0, 0.1, grid.x) - smoothstep(0.9, 1.0, grid.x);
  line *= smoothstep(0.0, 0.1, grid.y) - smoothstep(0.9, 1.0, grid.y);

  vec3 color = vec3(line * abs(sin(u_time)), line * st.x, line * st.y);

  gl_FragColor = vec4(color, 1.0);
}