#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D position;
out uvec4 light;

void main() {
    ivec2 size = textureSize(position, 0);
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    vec3 center = texelFetch(position, pixel, 0).xyz;
    float obstruction = 0.;
    for (int y = -1; y <= 1; ++y) {
        for (int x = -1; x <= 1; ++x) {
            if (x == 0 && y == 0) continue;
            float slope = 0.;
            for (int step = 1; step <= 27; step *= 3) {
                ivec2 p = pixel + ivec2(x, y) * step;
                if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, size))) break;
                vec3 d = texelFetch(position, p, 0).xyz - center;
                slope = max(slope, d.y / length(d.xz));
            }
            obstruction += slope / sqrt(1. + slope * slope);
        }
    }
    uint sky = uint(255. * clamp(1. - .14 * obstruction, 0., 1.));
    light = uvec4(255u, sky, 0u, 255u);
}
