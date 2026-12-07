import { MACHADO, type Vision } from '../core/cvd';

/**
 * QA tool: open the game with ?cvd=protan, ?cvd=deutan or ?cvd=tritan to see the whole
 * screen roughly as a player with that colour-vision type would. Uses an SVG colour
 * matrix in linear RGB, the same matrices as the automated check in src/core/cvd.ts.
 */
export function applyCvdPreview(doc: Document = document, search = location.search): Vision | null {
  const v = new URLSearchParams(search).get('cvd') as Vision | null;
  if (!v || !(v in MACHADO)) return null;
  const m = MACHADO[v as keyof typeof MACHADO];
  const row = (i: number) => `${m[i]} ${m[i + 1]} ${m[i + 2]} 0 0`;
  const wrap = doc.createElement('div');
  wrap.innerHTML = `<svg width="0" height="0" style="position:absolute"><filter id="cvd" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${row(0)} ${row(3)} ${row(6)} 0 0 0 1 0"/></filter></svg>`;
  doc.body.appendChild(wrap.firstElementChild!);
  doc.documentElement.style.filter = 'url(#cvd)';
  return v;
}
