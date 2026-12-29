// Runs inside the page (Playwright serialises it): what a frame contains, read back from its pixels.
export function measure({ canvas, before }) {
  const c = document.createElement('canvas')
  c.width = canvas.width
  c.height = canvas.height
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(canvas, 0, 0)
  const px = g.getImageData(0, 0, c.width, c.height).data
  let filled = 0, edge = 0, changed = 0
  const old = before && window.kept?.[before]
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3], p = i / 4, x = p % c.width, y = (p - x) / c.width
    if (a > 8) filled++
    // The soft ground shadow may fade out past the frame. The object may not.
    if (a > 110 && (x === 0 || y === 0 || x === c.width - 1 || y === c.height - 1)) edge++
    if (old && (Math.abs(px[i] - old[i]) > 2 || Math.abs(px[i + 1] - old[i + 1]) > 2 || Math.abs(px[i + 2] - old[i + 2]) > 2 || Math.abs(a - old[i + 3]) > 2)) changed++
  }
  const total = px.length / 4
  return { px, coverage: filled / total, edge, changed: old ? changed / total : null }
}
