// Light that walls, floor and ceiling throw back inside a room: a warm share of each surface's own colour, without a lamp.
const BOUNCE = 'vec3(.30, .21, .12)', made = new Map();

// What the lamps of a room add, by the distance of each point from them, as strong as `warm.value`; no light of the scene is added.
const lit = (s, {at, warm}) => {
  s.uniforms.uLamps = {value: at}; s.uniforms.uWarm = warm;
  s.vertexShader = 'varying vec3 vRoom;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = `varying vec3 vRoom; uniform vec3 uLamps[${at.length}]; uniform float uWarm;\n` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float near = 0.22; for (int i = 0; i < ${at.length}; i++) { vec3 d = vRoom - uLamps[i]; near += 1.0 / (1.0 + 0.45 * dot(d, d)); }
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.56, 0.22) * (uWarm * near); }`);
};

// The twin of a material that gives that light; one per source and set of lamps, so that rooms share their programs.
function twin(m, lamps) {
  const key = lamps ? lamps.made : made;
  if (key.has(m)) return key.get(m);
  const c = m.clone(), compile = m.onBeforeCompile, program = m.customProgramCacheKey();
  c.onBeforeCompile = (s, r) => { compile.call(c, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ${BOUNCE};`); if (lamps) lit(s, lamps); };
  c.customProgramCacheKey = () => `${program}-indoors${lamps ? '-lamps' + lamps.at.length : ''}`; key.set(m, c); return c;
}

/* Gives every mesh of a group the light of a room, and that of its `lamps` if any: {at: their places in the world, warm: a uniform, made: an empty Map}. */
export function indoors(group, lamps) { group.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial) m.material = twin(m.material, lamps); }); return group; }
