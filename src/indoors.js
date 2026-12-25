// Light that walls, floor and ceiling throw back inside a room: a warm share of each surface's own colour, without a lamp.
const BOUNCE = 'vec3(.30, .21, .12)', made = new Map();

// The twin of a material that gives that light; one per source, so that rooms share their programs.
function twin(m) {
  if (made.has(m)) return made.get(m);
  const c = m.clone(), compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  c.onBeforeCompile = (s, r) => { compile.call(c, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ${BOUNCE};`); };
  c.customProgramCacheKey = () => `${key}-indoors`; made.set(m, c); return c;
}

/* Gives every mesh of a group the light of a room. */
export function indoors(group) { group.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial) m.material = twin(m.material); }); return group; }
