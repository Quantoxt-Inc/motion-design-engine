// Putting a transparent picture on a flat colour with ffmpeg, without shifting that colour.
// `overlay` works in YUV unless told otherwise: the colour is then converted and rounded twice (#ECECEC came out as #E9EBE8).
// Input 0 is the picture. fps makes it a clip that ends with the input.
export const onFlat = (color, w, h, fps) =>
  `color=${color}:s=${w}x${h}${fps ? `:r=${fps}` : ''},format=gbrp[b];[b][0]overlay=${fps ? 'shortest=1:' : ''}format=gbrp`
