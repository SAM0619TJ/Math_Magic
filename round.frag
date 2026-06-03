#ifdef GL_ES
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;

void main() {
  // Normalized coordinates (aspect-ratio corrected)
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

  // Distance from center
  float dist = length(uv);

  // Pulsating radius
  float radius = 0.25 + 0.2 * sin(u_time);

  // Edge glow (compute before discard)
  float glow = 0.02 / abs(dist - radius);

  // Discard pixels outside the circle
  if (dist > radius) {
    discard;
  }

  // Circle fill + glow color
  vec3 color = vec3(sin(u_time), 0.25 * cos(u_time), 0.23 * sin(u_time + 1.0));
  color += vec3(1.0, 1.0, 0.5) * glow;

  gl_FragColor = vec4(color, 1.0);
}
