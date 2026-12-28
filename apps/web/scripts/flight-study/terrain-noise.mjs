// Diagnostic only. Install with await page.addInitScript(terrainNoise).
// Check window.__terrainNoise after loading. Reject a zero replacement count,
// a compile failure, a different active shader set or unmatched frame pairs.
export function terrainNoise() {
  const gl = WebGL2RenderingContext.prototype, source = gl.shaderSource
  const seen = window.__terrainNoise = { candidates: 0, replaced: 0 }
  gl.shaderSource = function (shader, text) {
    if (text.includes('vec4 swell(vec2 q)') && text.includes('vec2 lots(ivec2 c)')) {
      seen.candidates++
      // Reuse the two coordinate products for all four corners. Unsigned
      // addition wraps in exactly the same way as unsigned multiplication.
      // Preserve the original order x0y0, x1y0, x0y1, x1y1.
      const calls = 'vec2 a=lots(c),b=lots(c+ivec2(1,0)),g=lots(c+ivec2(0,1)),h=lots(c+1);'
      const gradients = 'gx=vec4(a.x,b.x,g.x,h.x),gy=vec4(a.y,b.y,g.y,h.y);'
      if (!text.includes(calls) || !text.includes(gradients)) return source.call(this, shader, text)
      text = text.replace(calls,
        `const uvec2 stride_=uvec2(1597334673u,3812015801u);
  uvec2 lo_=uvec2(c)*stride_,hi_=lo_+stride_;
  uvec2 xx_=uvec2(lo_.x,hi_.x)^sown;
  uvec4 h=(xx_.xyxy^uvec4(lo_.yy,hi_.yy))*1597334673u;
  h^=h>>15;h*=2246822519u;h^=h>>13;`,
      ).replace(gradients, 'gx=vec4(h&65535u)/65535.-.5,gy=vec4(h>>16)/65535.-.5;')
      seen.replaced++
    }
    return source.call(this, shader, text)
  }
}
