// The diffuse skylight term of apps/web/src/sandbox/land/field.ts grid().
// The axes stretch away from the landing site. Use distance in metres.
#include <metal_stdlib>
using namespace metal;

kernel void horizon(texture2d<float, access::read> position [[texture(0)]],
                    texture2d<uint, access::write> light [[texture(1)]],
                    uint2 pixel [[thread_position_in_grid]]) {
    int n = int(position.get_width());
    if (any(pixel >= uint2(n))) return;
    float3 center = position.read(pixel).xyz;
    float obstruction = 0;
    for (int y = -1; y <= 1; ++y) {
        for (int x = -1; x <= 1; ++x) {
            if (!x && !y) continue;
            float slope = 0;
            for (int step = 1; step <= 27; step *= 3) {
                int2 p = int2(pixel) + int2(x, y) * step;
                if (any(p < 0) || any(p >= n)) break;
                float3 d = position.read(uint2(p)).xyz - center;
                slope = max(slope, d.y / length(d.xz));
            }
            obstruction += slope / sqrt(1.0f + slope * slope);
        }
    }
    uint sky = uint(255.0f * saturate(1.0f - 0.14f * obstruction));
    light.write(uint4(255, sky, 0, 255), pixel);
}
