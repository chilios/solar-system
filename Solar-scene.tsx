import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  BODY_BY_ID,
  BODIES,
  childrenOf,
  EARTH_PERIOD,
  omegaFor,
  orbitPosition,
  SUN,
  type BodyDef,
} from "./bodies";
import { labelEls, simYears, useSim } from "./store";
import { getTexture } from "./textures";

const MAX_TRAIL = 80;
const TRAIL_STEP = 0.035;

const pointer = { x: 0, y: 0, down: false, moved: false };
const worldPos = new Map<string, THREE.Vector3>();

function worldOf(id: string) {
  let v = worldPos.get(id);
  if (!v) {
    v = new THREE.Vector3();
    worldPos.set(id, v);
  }
  return v;
}

const reduceMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SUN_HALO = {
  uColor: { value: new THREE.Color("#ffb56a") },
  uPower: { value: 1.55 },
  uStrength: { value: 0.38 },
};

const ATMO_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const ATMO_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  uniform vec3 uColor;
  uniform float uPower;
  uniform float uStrength;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - clamp(dot(normalize(vNormal), viewDir), 0.0, 1.0), uPower);
    gl_FragColor = vec4(uColor, fres * uStrength);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const RING_VERT = /* glsl */ `
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  varying vec3 vLocal;
  uniform float uInner;
  uniform float uOuter;
  uniform vec3 uColor;
  uniform float uStrength;
  void main() {
    float r = length(vLocal.xy);
    float t = clamp((r - uInner) / max(0.0001, uOuter - uInner), 0.0, 1.0);
    float bands = 0.55 + 0.45 * sin(t * 52.0 + sin(t * 17.0) * 2.0);
    float gap = smoothstep(0.01, 0.028, abs(t - 0.56));
    float edge = smoothstep(0.0, 0.035, t) * smoothstep(1.0, 0.88, t);
    float alpha = (0.18 + 0.72 * bands) * gap * edge * uStrength;
    vec3 col = mix(uColor * 0.62, uColor, bands);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function hitRadius(body: BodyDef) {
  if (body.kind === "star") return body.radius * 1.05;
  if (body.kind === "moon") return Math.max(body.radius * 1.7, 0.28);
  return Math.max(body.radius * 1.12, 0.72);
}

function Atmosphere({
  radius,
  color,
  power,
  strength,
}: {
  radius: number;
  color: string;
  power: number;
  strength: number;
}) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uStrength: { value: strength },
    }),
    [color, power, strength],
  );
  return (
    <mesh renderOrder={3}>
      <sphereGeometry args={[radius, 40, 32]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={ATMO_VERT}
        fragmentShader={ATMO_FRAG}
      />
    </mesh>
  );
}

function Rings({
  inner,
  outer,
  color,
  strength,
}: {
  inner: number;
  outer: number;
  color: string;
  strength: number;
}) {
  const uniforms = useMemo(
    () => ({
      uInner: { value: inner },
      uOuter: { value: outer },
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
    }),
    [inner, outer, color, strength],
  );
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
      <ringGeometry args={[inner, outer, 128]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        uniforms={uniforms}
        vertexShader={RING_VERT}
        fragmentShader={RING_FRAG}
      />
    </mesh>
  );
}

function OrbitPath({ body }: { body: BodyDef }) {
  const show = useSim((s) => s.trails);
  const hot = useSim((s) => s.focus === body.id);
  const line = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const tmp = new THREE.Vector3();
    const n = 180;
    for (let i = 0; i <= n; i++) {
      orbitPosition(body, (i / n) * Math.PI * 2, tmp);
      pts.push(tmp.clone());
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: body.trail,
      transparent: true,
      opacity: 0.22,
    });
    const obj = new THREE.Line(geo, mat);
    obj.frustumCulled = false;
    return obj;
  }, [body]);

  useEffect(() => {
    const mat = line.material as THREE.LineBasicMaterial;
    mat.opacity = hot ? 0.72 : 0.2;
    mat.color.set(hot ? "#f2f4f7" : body.trail);
    line.visible = show;
  }, [line, hot, show, body.trail]);

  useEffect(() => {
    return () => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    };
  }, [line]);

  return <primitive object={line} />;
}

function LabelProjector() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const tmp = useRef(new THREE.Vector3());
  useFrame(() => {
    const { labels, focus, hover } = useSim.getState();
    for (const body of BODIES) {
      const el = labelEls.get(body.id);
      const p = worldPos.get(body.id);
      if (!el) continue;
      const hot = focus === body.id || hover === body.id;
      const show = body.kind === "moon" ? hot : labels || hot;
      if (!show || !p) {
        el.style.display = "none";
        continue;
      }
      const lift = (body.ring?.outer ?? body.radius) + 0.28;
      tmp.current.copy(p);
      tmp.current.y += lift;
      tmp.current.project(camera);
      if (tmp.current.z > 1) {
        el.style.display = "none";
        continue;
      }
      const x = (tmp.current.x * 0.5 + 0.5) * size.width;
      const y = (-tmp.current.y * 0.5 + 0.5) * size.height;
      el.style.display = "block";
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -120%)`;
      el.dataset.hot = hot ? "true" : "false";
    }
  });
  return null;
}

function SelectMark({ body }: { body: BodyDef }) {
  const on = useSim((s) => s.focus === body.id);
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!ref.current || reduceMotion) return;
    ref.current.rotation.y += Math.min(delta, 0.05) * 0.45;
  });
  if (!on) return null;
  const r = body.ring ? body.ring.outer * 1.14 : body.radius * 1.62;
  const w = Math.max(0.015, body.radius * 0.035);
  return (
    <group ref={ref}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r - w, r + w, 72, 1, 0.15, Math.PI * 1.45]} />
        <meshBasicMaterial color="#e7ebf2" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Orbiter({ body }: { body: BodyDef }) {
  const posRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Mesh>(null);
  const cloudRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const theta = useRef(body.phase);
  const spin = useRef(0);
  const lastTrail = useRef(body.phase);
  const trailCount = useRef(0);
  const trailHead = useRef(0);
  const tmp = useRef(new THREE.Vector3());
  const world = useRef(new THREE.Vector3());
  const ring = useRef(new Float32Array(MAX_TRAIL * 3));
  const trailColor = useMemo(() => new THREE.Color(body.trail), [body.trail]);
  const gl = useThree((s) => s.gl);

  const surface = useMemo(() => (body.kind === "star" ? null : getTexture(body.texture)), [body]);
  const sunTex = useMemo(() => (body.kind === "star" ? getTexture("sun") : null), [body.kind]);
  const clouds = useMemo(() => (body.id === "earth" ? getTexture("clouds") : null), [body.id]);

  const trail = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_TRAIL * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_TRAIL * 3), 3));
    geo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    return line;
  }, []);

  useEffect(() => {
    return () => {
      trail.geometry.dispose();
      (trail.material as THREE.Material).dispose();
    };
  }, [trail]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const { paused, speed, trails } = useSim.getState();
    const step = paused ? 0 : dt * speed;
    if (body.distance > 0) {
      theta.current = (theta.current + omegaFor(body) * step) % (Math.PI * 2);
      orbitPosition(body, theta.current, tmp.current);
      posRef.current?.position.copy(tmp.current);
    }
    spin.current += body.spin * step;
    if (spinRef.current) spinRef.current.rotation.y = spin.current;
    if (cloudRef.current) cloudRef.current.rotation.y = spin.current * 1.18;
    if (glowRef.current && !reduceMotion) {
      const pulse = paused ? 1 : 1 + Math.sin(simYears.value * 90) * 0.025;
      glowRef.current.scale.setScalar(pulse);
    }
    if (posRef.current) {
      posRef.current.getWorldPosition(world.current);
      worldOf(body.id).copy(world.current);
    }
    trail.visible = trails && body.distance > 0;
    if (!paused && body.distance > 0 && trails) {
      let d = theta.current - lastTrail.current;
      if (d < -Math.PI) d += Math.PI * 2;
      if (d > 0) {
        const samples = Math.min(32, Math.floor(d / TRAIL_STEP));
        const posAttr = trail.geometry.getAttribute("position") as THREE.BufferAttribute;
        const colAttr = trail.geometry.getAttribute("color") as THREE.BufferAttribute;
        const pos = posAttr.array as Float32Array;
        const col = colAttr.array as Float32Array;
        for (let s = 1; s <= samples; s++) {
          orbitPosition(body, lastTrail.current + TRAIL_STEP * s, tmp.current);
          const h = trailHead.current;
          ring.current[h * 3] = tmp.current.x;
          ring.current[h * 3 + 1] = tmp.current.y;
          ring.current[h * 3 + 2] = tmp.current.z;
          trailHead.current = (h + 1) % MAX_TRAIL;
          trailCount.current = Math.min(MAX_TRAIL, trailCount.current + 1);
        }
        if (samples > 0) {
          lastTrail.current = (lastTrail.current + TRAIL_STEP * samples) % (Math.PI * 2);
          const n = trailCount.current;
          const start = (trailHead.current - n + MAX_TRAIL) % MAX_TRAIL;
          for (let i = 0; i < n; i++) {
            const src = ((start + i) % MAX_TRAIL) * 3;
            pos[i * 3] = ring.current[src] ?? 0;
            pos[i * 3 + 1] = ring.current[src + 1] ?? 0;
            pos[i * 3 + 2] = ring.current[src + 2] ?? 0;
            const f = n <= 1 ? 1 : i / (n - 1);
            col[i * 3] = trailColor.r * f;
            col[i * 3 + 1] = trailColor.g * f;
            col[i * 3 + 2] = trailColor.b * f;
          }
          posAttr.needsUpdate = true;
          colAttr.needsUpdate = true;
          trail.geometry.setDrawRange(0, n);
        }
      }
    }
  });

  const kids = childrenOf(body.id);

  return (
    <group rotation={[0, body.node, 0]}>
      {body.distance > 0 && <OrbitPath body={body} />}
      {body.distance > 0 && <primitive object={trail} />}
      <group ref={posRef}>
        <mesh
          onClick={(e) => {
            e.stopPropagation();
            if (pointer.moved) return;
            useSim.getState().setFocus(body.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            gl.domElement.style.cursor = "pointer";
            useSim.getState().setHover(body.id);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            if (useSim.getState().hover === body.id) useSim.getState().setHover(null);
            gl.domElement.style.cursor = "";
          }}
        >
          <sphereGeometry args={[hitRadius(body), 16, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        <group rotation={[body.tilt, 0, 0]}>
          {body.kind === "star" && sunTex ? (
            <mesh ref={spinRef}>
              <sphereGeometry args={[body.radius, 64, 48]} />
              <meshBasicMaterial map={sunTex} toneMapped={false} />
            </mesh>
          ) : (
            <mesh ref={spinRef}>
              <sphereGeometry
                args={[body.radius, body.kind === "moon" ? 32 : 48, body.kind === "moon" ? 24 : 36]}
              />
              <meshStandardMaterial
                map={surface}
                color="#ffffff"
                roughness={body.roughness}
                metalness={0.04}
                emissive={body.swatch}
                emissiveMap={surface}
                emissiveIntensity={0.16}
              />
            </mesh>
          )}
          {clouds && (
            <mesh ref={cloudRef}>
              <sphereGeometry args={[body.radius * 1.025, 40, 32]} />
              <meshStandardMaterial
                map={clouds}
                transparent
                depthWrite={false}
                opacity={0.78}
                roughness={1}
                metalness={0}
              />
            </mesh>
          )}
          {body.ring && (
            <Rings
              inner={body.ring.inner}
              outer={body.ring.outer}
              color={body.ring.color}
              strength={body.ring.strength}
            />
          )}
          {body.atmosphere && body.kind !== "star" && (
            <Atmosphere
              radius={body.radius * 1.06}
              color={body.atmosphere}
              power={2.8}
              strength={0.72}
            />
          )}
          {body.kind === "star" && (
            <>
              <Atmosphere radius={body.radius * 1.28} color="#ffd7aa" power={2.1} strength={0.9} />
              <mesh ref={glowRef}>
                <sphereGeometry args={[body.radius * 1.9, 32, 24]} />
                <shaderMaterial
                  transparent
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  uniforms={SUN_HALO}
                  vertexShader={ATMO_VERT}
                  fragmentShader={ATMO_FRAG}
                />
              </mesh>
            </>
          )}
          <SelectMark body={body} />
        </group>

        {body.kind === "star" && <pointLight color="#fff1dc" intensity={820} distance={0} decay={2} />}
        {kids.map((kid) => (
          <Orbiter key={kid.id} body={kid} />
        ))}
      </group>
    </group>
  );
}

function Starfield() {
  const geo = useMemo(() => {
    let s = 42;
    const rnd = () => {
      s = (s * 16807 + 11) % 2147483647;
      return (s & 2147483647) / 2147483647;
    };
    const count = 2800;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 220 + rnd() * 280;
      const theta = rnd() * Math.PI * 2;
      const phi = Math.acos(2 * rnd() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
      const tint = 0.62 + rnd() * 0.38;
      colors[i * 3] = tint * 0.86;
      colors[i * 3 + 1] = tint * 0.9;
      colors[i * 3 + 2] = tint;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeBoundingSphere();
    return g;
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial
        size={1.7}
        sizeAttenuation={false}
        vertexColors
        transparent
        opacity={0.92}
        depthWrite={false}
      />
    </points>
  );
}

function MilkyWay() {
  const geo = useMemo(() => {
    let s = 99;
    const rnd = () => {
      s = (s * 48271) % 2147483647;
      return s / 2147483647;
    };
    const count = 1600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rnd() * Math.PI * 2;
      const spread = (rnd() + rnd() - 1) * (rnd() * 0.42);
      const phi = Math.PI / 2 + spread;
      const r = 250 + rnd() * 220;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.computeBoundingSphere();
    return g;
  }, []);
  return (
    <group rotation={[0.62, 0.35, 0.18]}>
      <points geometry={geo}>
        <pointsMaterial
          color="#c5d0e2"
          size={1.35}
          sizeAttenuation={false}
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </points>
    </group>
  );
}

function Belt() {
  const geo = useMemo(() => {
    let s = 7;
    const rnd = () => {
      s = (s * 1103515245 + 12345) & 2147483647;
      return s / 2147483647;
    };
    const count = 1500;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = 16.55 + rnd() * 2.15;
      const th = rnd() * Math.PI * 2;
      positions[i * 3] = Math.cos(th) * a;
      positions[i * 3 + 1] = (rnd() - 0.5) * 0.42;
      positions[i * 3 + 2] = Math.sin(th) * a;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);
  const ref = useRef<THREE.Points>(null);
  useFrame((_, delta) => {
    const { paused, speed } = useSim.getState();
    if (!ref.current || paused) return;
    ref.current.rotation.y += Math.min(delta, 0.05) * 0.012 * speed;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#a39c93" size={1.25} sizeAttenuation={false} transparent opacity={0.75} />
    </points>
  );
}

function SimClock() {
  const acc = useRef(0);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const { paused, speed, years } = useSim.getState();
    if (!paused) simYears.value += (dt * speed) / EARTH_PERIOD;
    acc.current += dt;
    if (acc.current >= 0.2 && Math.abs(years - simYears.value) > 0.00001) {
      acc.current = 0;
      useSim.getState().setYears(simYears.value);
    }
  });
  return null;
}

function CameraRig({ controls }: { controls: RefObject<OrbitControlsImpl | null> }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const mode = useRef<"free" | "follow" | "restore">("free");
  const prev = useRef<string | null>(null);
  const zoom = useRef(1);
  const camPos = useRef(new THREE.Vector3(24, 16, 34));
  const lookSmoothed = useRef(new THREE.Vector3(0, 0, 0));
  const savedPos = useRef(new THREE.Vector3(24, 16, 34));
  const savedTarget = useRef(new THREE.Vector3(-2, 0, 0));
  const desired = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const forward = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());
  const camUp = useRef(new THREE.Vector3());
  const radial = useRef(new THREE.Vector3());
  const side = useRef(new THREE.Vector3());
  const worldUp = useRef(new THREE.Vector3(0, 1, 0));

  useEffect(() => {
    const el = gl.domElement;
    el.style.touchAction = "none";
    const onWheel = (e: WheelEvent) => {
      if (!useSim.getState().focus) return;
      e.preventDefault();
      zoom.current = THREE.MathUtils.clamp(zoom.current * Math.exp(e.deltaY * 0.0011), 0.42, 3.4);
    };
    const down = (e: PointerEvent) => {
      pointer.down = true;
      pointer.moved = false;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!pointer.down) return;
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      if (dx * dx + dy * dy > 16) pointer.moved = true;
    };
    const up = () => {
      pointer.down = false;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const focus = useSim.getState().focus;
    const ctl = controls.current;
    if (focus !== prev.current) {
      if (focus && mode.current !== "follow") {
        savedPos.current.copy(camera.position);
        if (ctl) savedTarget.current.copy(ctl.target);
        if (ctl) ctl.enabled = false;
        camPos.current.copy(camera.position);
        camera.getWorldDirection(forward.current);
        lookSmoothed.current.copy(camera.position).addScaledVector(forward.current, 14);
        mode.current = "follow";
        zoom.current = 1;
      } else if (focus) {
        zoom.current = 1;
      } else if (prev.current) {
        mode.current = "restore";
        if (ctl) ctl.enabled = false;
      }
      prev.current = focus;
    }

    const k = reduceMotion ? 1 : 1 - Math.exp(-2.8 * dt);

    if (mode.current === "follow" && focus) {
      const p = worldPos.get(focus);
      const body = BODY_BY_ID[focus];
      if (!p || !body) return;
      const dist = body.focusDist * zoom.current;
      if (p.lengthSq() < 0.04) {
        desired.current.set(dist * 0.35, dist * 0.42, dist * 0.92);
      } else {
        radial.current.copy(p).normalize();
        side.current.set(-radial.current.z, 0, radial.current.x);
        if (side.current.lengthSq() < 1e-6) side.current.set(1, 0, 0);
        side.current.normalize();
        desired.current
          .copy(p)
          .addScaledVector(side.current, dist * 0.92)
          .addScaledVector(radial.current, dist * 0.22);
        desired.current.y += dist * 0.36;
      }
      forward.current.copy(p).sub(desired.current);
      const distCam = Math.max(0.001, forward.current.length());
      forward.current.multiplyScalar(1 / distCam);
      right.current.crossVectors(forward.current, worldUp.current);
      if (right.current.lengthSq() < 1e-6) right.current.set(1, 0, 0);
      right.current.normalize();
      camUp.current.crossVectors(right.current, forward.current).normalize();
      const persp = camera as THREE.PerspectiveCamera;
      const fov = (persp.fov * Math.PI) / 180;
      const halfH = Math.tan(fov / 2) * distCam;
      const halfW = halfH * persp.aspect;
      const narrow = state.size.width < 768;
      const ndcX = narrow ? 0 : -0.2;
      const ndcY = narrow ? 0.18 : 0.02;
      look.current
        .copy(p)
        .addScaledVector(right.current, -ndcX * halfW)
        .addScaledVector(camUp.current, -ndcY * halfH);
      camPos.current.lerp(desired.current, k);
      lookSmoothed.current.lerp(look.current, k);
      camera.position.copy(camPos.current);
      camera.lookAt(lookSmoothed.current);
      return;
    }

    if (mode.current === "restore") {
      camPos.current.lerp(savedPos.current, k);
      lookSmoothed.current.lerp(savedTarget.current, k);
      camera.position.copy(camPos.current);
      camera.lookAt(lookSmoothed.current);
      if (
        camPos.current.distanceTo(savedPos.current) < 0.2 &&
        lookSmoothed.current.distanceTo(savedTarget.current) < 0.2
      ) {
        camera.position.copy(savedPos.current);
        if (ctl) {
          ctl.target.copy(savedTarget.current);
          ctl.enabled = true;
          ctl.update();
        }
        mode.current = "free";
      }
    }
  });

  return null;
}

function Scene() {
  const controls = useRef<OrbitControlsImpl>(null);
  useEffect(() => {
    const ctl = controls.current;
    if (!ctl) return;
    ctl.target.set(-2, 0, 0);
    ctl.update();
  }, []);
  return (
    <>
      <color attach="background" args={["#07080b"]} />
      <ambientLight intensity={0.18} color="#c5d0e0" />
      <hemisphereLight color="#d5deea" groundColor="#12141a" intensity={0.28} />
      <Starfield />
      <MilkyWay />
      <Belt />
      <Orbiter body={SUN} />
      <LabelProjector />
      <SimClock />
      <CameraRig controls={controls} />
      <OrbitControls
        ref={controls}
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={2.4}
        maxDistance={150}
        minPolarAngle={0.08}
        maxPolarAngle={Math.PI * 0.92}
        rotateSpeed={0.72}
        zoomSpeed={0.85}
      />
    </>
  );
}

export function SolarScene() {
  return (
    <Canvas
      camera={{ position: [24, 16, 34], fov: 42, near: 0.05, far: 900 }}
      dpr={[1, 1.7]}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.setClearColor("#07080b");
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
      }}
    >
      <Scene />
    </Canvas>
  );
}
