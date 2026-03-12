import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function ThreeBackground() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f0f0f');

    const camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.z = 7;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    const count = 3000;
    const spread = 12;
    const positions = new Float32Array(count * 3);
    const original = new Float32Array(count * 3);
    const mouse = { x: 0, y: 0 };

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      const x = (Math.random() - 0.5) * spread;
      const y = (Math.random() - 0.5) * spread;
      const z = (Math.random() - 0.5) * spread;
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
      original[i3] = x;
      original[i3 + 1] = y;
      original[i3 + 2] = z;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: '#2c2cf0',
      size: 0.02,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    const burst = {
      active: false,
      center: new THREE.Vector3(),
      radius: 2.5,
      strength: 0,
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    const onMouseMove = (event) => {
      mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    };

    const onClick = () => {
      const cursorX = mouse.x * 10;
      const cursorY = mouse.y * 10;
      burst.center.set(cursorX, cursorY, 0);
      burst.active = true;
      burst.strength = 0.2;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('click', onClick);
    renderer.domElement.style.position = 'fixed';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.width = '100vw';
    renderer.domElement.style.height = '100vh';
    renderer.domElement.style.zIndex = '0';
    renderer.domElement.style.pointerEvents = 'none';

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      const cursorX = mouse.x * 10;
      const cursorY = mouse.y * 10;
      const repelRadius = 2.0;

      for (let i = 0; i < count; i += 1) {
        const i3 = i * 3;
        let px = positions[i3];
        let py = positions[i3 + 1];
        let pz = positions[i3 + 2];

        const ox = original[i3];
        const oy = original[i3 + 1];
        const oz = original[i3 + 2];

        const wave =
          Math.sin(elapsed * 0.8 + ox * 0.6 + oz * 0.4) * 0.03 +
          Math.cos(elapsed * 0.65 + oy * 0.5) * 0.02;

        const dx = px - cursorX;
        const dy = py - cursorY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < repelRadius) {
          const force = (repelRadius - distance) / repelRadius;
          px += dx * force * 0.3;
          py += dy * force * 0.3;
        } else {
          px += (ox - px) * 0.05;
          py += (oy - py) * 0.05;
        }

        if (burst.active) {
          const bdx = px - burst.center.x;
          const bdy = py - burst.center.y;
          const bdz = pz - burst.center.z;
          const bdist = Math.sqrt(bdx * bdx + bdy * bdy + bdz * bdz);
          if (bdist < burst.radius) {
            const impulse = (1 - bdist / burst.radius) * burst.strength * 0.45;
            const inv = 1 / (bdist + 0.0001);
            px += bdx * inv * impulse;
            py += bdy * inv * impulse;
            pz += bdz * inv * impulse;
          }
        }

        pz += ((oz + wave) - pz) * 0.04;

        positions[i3] = px;
        positions[i3 + 1] = py;
        positions[i3 + 2] = pz;
      }

      if (burst.active) {
        burst.strength = THREE.MathUtils.lerp(burst.strength, 0, 0.06);
        if (burst.strength < 0.002) {
          burst.strength = 0;
          burst.active = false;
        }
      }

      points.rotation.y += 0.0008;
      points.rotation.x += 0.00025;

      geometry.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('click', onClick);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div className="three-bg" ref={containerRef} />;
}

export default ThreeBackground;
