export function elevation(grid, x, y) {
  if (!grid) return 0;
  const [ex, ey] = grid.extent;
  const u = Math.max(0, Math.min(grid.nx - 1.001, grid.origin ? (x-grid.origin[0])/grid.step : (x + ex) / (2 * ex) * (grid.nx - 1)));
  const v = Math.max(0, Math.min(grid.ny - 1.001, grid.origin ? (y-grid.origin[1])/grid.step : (y + ey) / (2 * ey) * (grid.ny - 1)));
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const offset = j * grid.nx + i, values = grid.tenths;
  const a = values[offset] * (1 - f) + values[offset + 1] * f;
  const b = values[offset + grid.nx] * (1 - f) + values[offset + grid.nx + 1] * f;
  return (a * (1 - g) + b * g) / 10;
}
