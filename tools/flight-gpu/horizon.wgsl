@group(0) @binding(0) var position: texture_2d<f32>;
@group(0) @binding(1) var light: texture_storage_2d<rgba8uint, write>;

@compute @workgroup_size(8, 8)
fn horizon(@builtin(global_invocation_id) id: vec3u) {
    let size = textureDimensions(position);
    if (any(id.xy >= size)) { return; }
    let pixel = vec2i(id.xy);
    let center = textureLoad(position, pixel, 0).xyz;
    var obstruction = 0.0;
    for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
            if (x == 0 && y == 0) { continue; }
            var slope = 0.0;
            for (var step = 1; step <= 27; step *= 3) {
                let p = pixel + vec2i(x, y) * step;
                if (any(p < vec2i(0)) || any(p >= vec2i(size))) { break; }
                let d = textureLoad(position, p, 0).xyz - center;
                slope = max(slope, d.y / length(d.xz));
            }
            obstruction += slope / sqrt(1.0 + slope * slope);
        }
    }
    let sky = u32(255.0 * saturate(1.0 - 0.14 * obstruction));
    textureStore(light, pixel, vec4u(255, sky, 0, 255));
}
