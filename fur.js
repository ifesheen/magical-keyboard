// Plush fur by "shell texturing": the surface is drawn many times, each layer a
// little further out, and only the strands survive in every layer.
import * as THREE from 'three';

const small = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
export const SHELLS = small ? 12 : 18;

const geoCache = new WeakMap();
function shellGeometry(src, shells) {
  let byCount = geoCache.get(src);
  if (!byCount) geoCache.set(src, (byCount = new Map()));
  if (byCount.has(shells)) return byCount.get(shells);
  const g = new THREE.InstancedBufferGeometry();
  g.index = src.index;
  g.setAttribute('position', src.attributes.position);
  g.setAttribute('normal', src.attributes.normal);
  g.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => (i + 1) / shells), 1));
  g.instanceCount = shells;
  src.computeBoundingSphere();
  g.boundingSphere = src.boundingSphere.clone();
  g.boundingSphere.radius *= 1.3;
  byCount.set(shells, g);
  return g;
}

/**
 * Fur material. `color` may be shared and animated by the caller.
 * length: strand length, density: strands per unit.
 */
export function furMaterial(color, { length = 0.1, density = 34, droop = 0.35, tip = 0.3 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, envMapIntensity: 0.35 });
  mat.alphaToCoverage = true;
  const uniforms = { uLen: { value: length }, uDen: { value: density }, uDroop: { value: droop }, uTip: { value: tip }, uWind: { value: new THREE.Vector3() } };
  mat.userData.fur = uniforms;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float shell;
        uniform float uLen, uDroop;
        uniform vec3 uWind;
        varying float vShell;
        varying vec3 vRoot;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShell = shell;
        vRoot = position;
        transformed += objectNormal * (uLen * shell);
        transformed.y -= uLen * uDroop * shell * shell;
        transformed += uWind * (shell * shell);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uDen, uTip;
        varying float vShell;
        varying vec3 vRoot;
        vec3 hash3(vec3 p){
          p = vec3(dot(p, vec3(127.1,311.7,74.7)), dot(p, vec3(269.5,183.3,246.1)), dot(p, vec3(113.5,271.9,124.6)));
          return fract(sin(p) * 43758.5453);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // one jittered strand per cell: cheap enough for many layers
        vec3 q = vRoot * uDen;
        vec3 h = hash3(floor(q));
        float best = length(fract(q) - 0.35 - h * 0.3) * 0.9;
        float id = h.x;
        float tall = 0.55 + 0.45 * id;
        float width = 0.78 * (1.0 - 0.7 * vShell / tall);
        float cover = (1.0 - smoothstep(width - 0.12, width + 0.06, best)) * (1.0 - smoothstep(tall - 0.06, tall + 0.04, vShell));
        if (vShell < 0.16) cover = max(cover, 1.0 - vShell * 3.0);
        if (cover < 0.05) discard;
        diffuseColor.rgb *= mix(0.66, 1.08, vShell) * (0.93 + 0.14 * id);
        diffuseColor.a = cover;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
        totalEmissiveRadiance += diffuseColor.rgb * (0.07 + rim * uTip) * vShell;`);
  };
  mat.customProgramCacheKey = () => 'fur';
  return mat;
}

/** Wraps a mesh in fur. The mesh itself stays as the solid core underneath. */
export function addFur(mesh, color, opts = {}) {
  const mat = furMaterial(color, opts);
  const fur = new THREE.Mesh(shellGeometry(mesh.geometry, opts.shells ?? SHELLS), mat);
  fur.raycast = () => {};
  mesh.add(fur);
  return mat;
}
