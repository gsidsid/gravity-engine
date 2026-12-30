import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender.js'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture.js'
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray.js'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D.js'
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js'
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { Color4 } from '@babylonjs/core/Maths/math.color.js'
import { startGPU, device as getDevice } from '../src/gpu/device.ts'

function format(name) {
  const match = /^(r|rg|rgba)(8unorm|16float|32float)$/.exec(name)
  if (!match) throw Error('Unsupported GPU fixture format ' + name)
  const channel = match[1].length, bytes = parseInt(match[2], 10) / 8
  return { channel, bytes,
    format: Constants['TEXTUREFORMAT_' + match[1].toUpperCase()],
    type: bytes === 1 ? Constants.TEXTURETYPE_UNSIGNED_BYTE :
      bytes === 2 ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_FLOAT }
}

export async function open({ flight, width, height }) {
  const canvas = document.querySelector('canvas')
  canvas.width = width
  canvas.height = height
  const engine = await startGPU(canvas, { flight })
  return attach({ canvas, engine })
}

/** Give a production scene the fixture's validation scope and teardown. */
export function attach({ canvas, engine, scene }) {
  const device = getDevice(engine)
  const failures = []
  device.addEventListener('uncapturederror', event => failures.push(event.error.message))
  device.pushErrorScope('validation')
  scene ??= new Scene(engine)
  const quad = new EffectRenderer(engine)

  async function read(source, { x = 0, y = 0, z = 0, width, height, level = 0 } = {}) {
    const internal = source.getInternalTexture?.() ?? source
    const texture = internal._hardwareTexture?.underlyingResource ?? internal
    const { channel, bytes } = format(texture.format)
    width ??= Math.max(1, texture.width >> level) - x
    height ??= Math.max(1, texture.height >> level) - y
    const stride = Math.ceil(width * channel * bytes / 256) * 256
    const buffer = device.createBuffer({
      size: stride * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    })
    try {
      engine.flushFramebuffer()
      const commands = device.createCommandEncoder()
      commands.copyTextureToBuffer({ texture, mipLevel: level, origin: { x, y, z } },
        { buffer, bytesPerRow: stride }, { width, height })
      device.queue.submit([commands.finish()])
      await buffer.mapAsync(GPUMapMode.READ)
      const data = new DataView(buffer.getMappedRange())
      const output = new (bytes === 1 ? Uint8Array : Float32Array)(channel * width * height)
      for (let row = 0, i = 0; row < height; ++row) {
        for (let col = 0; col < width * channel; ++col) {
          const offset = row * stride + col * bytes
          output[i++] = bytes === 1 ? data.getUint8(offset) : bytes === 2 ?
            data.getFloat16(offset, true) : data.getFloat32(offset, true)
        }
      }
      return output
    } finally {
      buffer.destroy()
    }
  }

  async function fragment({ source, width = 1, height = 1, uniforms = [], samplers = [], outputs = ['rgba8unorm'],
    name = 'GPU fixture', defines, vertexShader, shaderLanguage = ShaderLanguage.WGSL, attributeNames = ['position'] }) {
    const wrapper = new EffectWrapper({
      engine, name, fragmentShader: source, useShaderStore: false, vertexShader, shaderLanguage,
      attributeNames, uniformNames: [...uniforms], samplerNames: [...samplers],
      defines: typeof defines === 'string' ? defines.split('\n') : defines,
    })
    await wrapper.effect.whenCompiledAsync()
    const channels = outputs.map(format)
    const options = { generateDepthBuffer: false, generateMipMaps: false, label: name }
    const rt = outputs.length === 1
      ? engine.createRenderTargetTexture({ width, height }, {
        ...options, type: channels[0].type, format: channels[0].format,
        samplingMode: Constants.TEXTURE_NEAREST_SAMPLINGMODE,
      })
      : engine.createMultipleRenderTarget({ width, height }, {
        ...options, textureCount: channels.length, types: channels.map(c => c.type),
        formats: channels.map(c => c.format), samplingModes: channels.map(() => Constants.TEXTURE_NEAREST_SAMPLINGMODE),
      }, false)
    const layout = engine.buildTextureLayout(outputs.map(() => true))
    const textures = rt.textures.map(internal => new BaseTexture(scene, internal))
    return {
      textures, effect: wrapper.effect,
      draw(bind = () => {}, { clear, alphaMode, points, indexCount } = {}) {
        const previous = engine._currentRenderTarget, previousLayout = engine._mrtAttachments
        const priorAlpha = engine.getAlphaMode()
        quad.saveStates()
        engine.bindFramebuffer(rt)
        if (rt.isMulti) engine.bindAttachments(layout)
        try {
          quad.setViewport()
          if (clear) engine.clear(new Color4(...clear), true, false, false)
          quad.applyEffectWrapper(wrapper)
          if (alphaMode !== undefined) engine.setAlphaMode(alphaMode)
          bind(wrapper.effect)
          // One pixel per vertex for geometry probes. The callback binds its
          // own vertex stream and the shader supplies the output coordinates.
          if (points !== undefined) engine.drawArraysType(Constants.MATERIAL_PointListDrawMode, 0, points)
          else if (indexCount !== undefined) engine.drawElementsType(Constants.MATERIAL_TriangleFillMode, 0, indexCount, 1)
          else if (attributeNames.length) quad.draw()
          else engine.drawArraysType(Constants.MATERIAL_TriangleFillMode, 0, 3)
        } finally {
          if (alphaMode !== undefined) engine.setAlphaMode(priorAlpha)
          quad.restoreStates()
          engine.unBindFramebuffer(rt)
          if (previous) {
            engine.bindFramebuffer(previous)
            if (previous.isMulti) engine.bindAttachments(previousLayout)
          }
          scene.resetCachedMaterial()
        }
      },
      read: (index = 0, options) => read(textures[index], options),
      dispose() {
        wrapper.dispose()
        for (const t of textures) { t._texture = null; t.dispose() }
        rt.dispose()
      },
    }
  }

  async function finish() {
    engine.flushFramebuffer()
    await device.queue.onSubmittedWorkDone()
    const validation = await device.popErrorScope()
    if (validation) failures.push(validation.message)
    quad.dispose()
    scene.dispose()
    engine.dispose()
    if (failures.length) throw Error(failures.join('\n'))
  }
  return { engine, scene, device, canvas, fragment, read, finish, Matrix, Vector2, Vector3, Vector4,
    FreeCamera, EffectRenderer, EffectWrapper, RawCubeTexture, RawTexture, RawTexture3D, RawTexture2DArray,
    Texture, Constants, BaseTexture, VertexBuffer, ShaderLanguage }
}
