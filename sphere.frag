#ifdef GL_ES
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;

void main(){
    // draw a 3d sphere using the distance from the center of the screen

    // Normalized coordinates (aspect-ratio corrected)
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

    // Distance from center
    float dist = length(uv);

    // Sphere radius
    float radius = 0.25;

    // Discard pixels outside the sphere
    if (dist > radius) {
        discard;
    }

    // Compute normal for lighting
    vec3 normal = vec3(uv, sqrt(radius * radius - dist * dist));

    // Light direction (rotating over time)
    vec3 lightDir = normalize(vec3(sin(u_time), cos(u_time), 1.0));

    // Diffuse lighting
    float diff = max(dot(normalize(normal), lightDir), 0.0);

    // Base color of the sphere
    vec3 baseColor = vec3(0.2, 0.5, 0.8);

    // Final color with lighting
    vec3 color = baseColor * diff;

    gl_FragColor = vec4(color, 1.0);
}