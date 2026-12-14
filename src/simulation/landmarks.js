import { ARTICLES } from '../data/expedition.js';
import { centerOfZone } from './model.js';
export const SURFACE_IDS = ['offshore-wind', 'cargo-tanker', 'oil-platform'];
export const LANDMARKS = ARTICLES.map(a => {
  const siblings = ARTICLES.filter(b => b.zone === a.zone);
  const i = siblings.indexOf(a);
  return {
    ...a,
    surface: SURFACE_IDS.includes(a.id),
    travel: a.zone === 'horizon' ? [0, 0, 0, .10, -.07][i] : centerOfZone(a.zone) + (i - (siblings.length - 1) / 2) * .17,
    x: a.zone === 'horizon' ? [20, 50, 80, 75, 75][i] : [23, 73, 25, 72, 23, 76][i % 6]
  };
});
// Share encounter positions across devices; alternate mobile lanes in travel order.
const MOBILE_LANES=new Map([...LANDMARKS].filter(a=>!a.surface).sort((a,b)=>a.travel-b.travel).map((a,i)=>[a.id,i%2]));
// The surface uses exactly the same screen-space waterline as the background shader.
export function landmarkLayout(a, travel, width = 1200, windowHeight = 900) {

  const mobile = width < 750;
  const distance = Math.abs(travel);
  const clamp = n => Math.min(1, Math.max(0, n));
  if (a.surface) {
    const opacity = clamp((.09 - distance) / .055);
    return { x: a.x, y: 50 + travel * 94, opacity, visible: opacity > 0,
      pixels: mobile ? Math.min(96,width*.24) : Math.min(205,width*.16,windowHeight*.176) };
  }
  const x = mobile ? (MOBILE_LANES.get(a.id) ? 74 : 26) : a.x;
  const anchor = encounterPosition(a, width);
  const y = (mobile ? 44 : 46) + (travel - anchor) * (mobile ? 175 : 154);
  const top = mobile ? 22 : x < 50 ? 32 : 19;
  const opacity = clamp((distance - .09) / .045) * clamp((y-top)/8) * clamp((69-y)/8);
  const pixels = mobile ? Math.min(140,width*.36) : Math.min(220,width*.177,windowHeight*.205);
  return {x, y, opacity, visible: opacity > 0, pixels};
}

export function encounterPosition(a, width) {
  if (a.id === 'ocean-heat') return width < 750 ? -.135 : -.14;
  if (a.id === 'ai-center') return .15;
  return a.travel;
}
