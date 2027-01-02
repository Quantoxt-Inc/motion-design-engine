// Letters at their true places. By default Chromium rounds each letter's width and place to whole pixels, so slow
// text jitters and its spacing is uneven. This asks for exact ones wherever a film sets a font. Chromium and Skia
// then draw the same pixels. `prototype`: a canvas context's prototype. Runs inside the page too, so it stands alone.
export function trueText(prototype) {
  const d = Object.getOwnPropertyDescriptor(prototype, 'font');
  Object.defineProperty(prototype, 'font', { ...d, set(font) {
    d.set.call(this, font);
    if (this.textRendering === 'auto') this.textRendering = 'geometricPrecision';   // a film's own choice stays
  } });
}
