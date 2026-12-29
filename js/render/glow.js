/* glow.js: additive blending that survives a see-through canvas.

   Three's AdditiveBlending scales alpha by itself, so a glow at a tenth
   opacity writes a hundredth of it to the canvas. Around the edge that rounds
   to nothing, and a browser compositing the canvas over the page discards any
   colour stored at zero alpha: the glow stopped dead at a hard grey edge
   where one step of 255 became none. Writing the alpha unscaled keeps every
   pixel's colour within what its alpha is allowed to carry. */
export function glowBlending(THREE) {
  return {
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor
  };
}
