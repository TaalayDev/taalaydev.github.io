import * as THREE from 'three';

// Three culls each InstancedMesh as a whole. A narrow viewport often sees
// just a handful of plants from a bed that spans the entire greenhouse.
export function mobileFoliage() {
  const batches = [];
  const matrix = new THREE.Matrix4(), previous = new THREE.Matrix4();
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere();

  // Static world-space planting only. Keep shadow casters and reflected
  // objects intact because those passes use different cameras.
  function add(mesh, wind = 0) {
    if (!mesh.count || mesh.castShadow || mesh.layers.isEnabled(1)) return;
    const { geometry, instanceMatrix, instanceColor, count } = mesh;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    // Indoor leaves bend in local space before the instance transform.
    const sway = mesh.material.userData.sway || 0;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const {min, max} = geometry.boundingBox;
    const bend = 4 * Math.hypot(1, .7) * sway * Math.max(min.y**2, max.y**2);
    mesh.frustumCulled = false; // Per-instance bounds below include both wind effects.
    const bounds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      mesh.getMatrixAt(i, matrix);
      sphere.copy(geometry.boundingSphere);
      sphere.radius += bend;
      sphere.applyMatrix4(matrix);
      sphere.center.toArray(bounds, 4*i);
      // Allow for the maximum sway in the outdoor vertex shader.
      bounds[4*i+3] = sphere.radius + wind * 1.5 *
        (Math.abs(sphere.center.y - matrix.elements[13]) + sphere.radius);
    }
    instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instanceColor.setUsage(THREE.DynamicDrawUsage);
    batches.push({ mesh, bounds, matrices: instanceMatrix.array.slice(),
      colors: instanceColor.array.slice(), indices: new Int32Array(count).fill(-1), keep: count });
  }

  function update(camera) {
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (matrix.equals(previous)) return;
    previous.copy(matrix);
    frustum.setFromProjectionMatrix(matrix);
    for (const {mesh, bounds, matrices, colors, indices, keep} of batches) {
      const {instanceMatrix, instanceColor} = mesh;
      let count = 0, changed = false;
      for (let i = 0; i < keep; i++) {
        sphere.center.fromArray(bounds, 4*i);
        sphere.radius = bounds[4*i+3];
        if (!frustum.intersectsSphere(sphere)) continue;
        if (indices[count] !== i) {
          indices[count] = i;
          for (let j = 0; j < 16; j++) instanceMatrix.array[count*16+j] = matrices[i*16+j];
          for (let j = 0; j < 3; j++) instanceColor.array[count*3+j] = colors[i*3+j];
          changed = true;
        }
        count++;
      }
      mesh.visible = count > 0;
      mesh.count = count;
      if (changed) instanceMatrix.needsUpdate = instanceColor.needsUpdate = true;
    }
  }
  // Draw only the first part of a batch. False when the mesh is not one of ours.
  function keep(mesh, share) {
    const batch = batches.find(b => b.mesh === mesh);
    if (!batch) return false;
    batch.keep = Math.ceil(batch.indices.length * share);
    previous.elements.fill(0);
    return true;
  }
  return { add, update, keep };
}
