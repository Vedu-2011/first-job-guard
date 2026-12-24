"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { clockState } from "@/lib/motion/clockState";

/* The 3D signature object (DESIGN-GUIDE section 6): a punch card going into a time clock.
   Round 4 art direction: a lacquered body (clearcoat over a fine grain), a brushed-metal bezel and slot lip, a glass
   face, lit only by a small "studio" of light panels (drei Lightformers) plus one key light, with a soft contact shadow.
   It leans toward the cursor. On wide screens the scroll story drives it through lib/motion/clockState:
   the card is pushed into the slot, the hands sweep to 11:30 (the end of Maya's late shift), and it turns to the result. */

const C = { body: "#f6efdc", ink: "#15130f", vest: "#ffd43b", flag: "#b42318", rim: "#ffb000", metal: "#cfc8b8" };
const SLOT_Y = 1.45;
const CARD_REST = SLOT_Y + 0.52; // card center while it waits in the slot
const CARD_IN = SLOT_Y - 0.42; // card center once punched (its top edge still shows)
const HERO_YAW = -0.42;
const SCENE_YAW = 0.34;
const SHIFT_END_HOUR = 11.5; // 11:30
const MINUTE_AT_END = -Math.PI; // minute hand pointing at the 6
const HOUR_AT_END = -(SHIFT_END_HOUR / 12) * Math.PI * 2;
const SPIN_TURNS = 3; // extra full turns of the minute hand during the sweep

interface Input { px: number; py: number }

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Card face drawn on a canvas: yellow header band, punched rows, a row of punched holes. No words, so nothing to translate. */
function useCardTexture() {
  return useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = 512; cv.height = 768;
    const g = cv.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#fbfaf4"; g.fillRect(0, 0, 512, 768);
    g.fillStyle = C.vest; g.fillRect(0, 0, 512, 110);
    g.fillStyle = C.ink; g.fillRect(36, 40, 220, 30);
    for (let i = 0; i < 7; i++) {
      const y = 150 + i * 72;
      if (i % 2 === 0) { g.fillStyle = "#efeadb"; g.fillRect(24, y - 10, 464, 60); }
      g.fillStyle = C.ink;
      g.fillRect(40, y + 10, 46, 18);
      if (i !== 2) {
        g.fillStyle = i === 1 || i === 4 ? C.flag : C.ink;
        g.fillRect(140, y + 6, 110, 26);
        g.fillRect(290, y + 6, 110, 26);
      }
    }
    // a row of punched holes along the bottom edge, two of them red (the motif from the hero)
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i === 1 || i === 4 ? C.flag : C.ink;
      g.beginPath(); g.arc(76 + i * 72, 700, 20, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, []);
}

/** Fine grain for roughness + bump, so the lacquer catches light unevenly like a real moulded part. */
function useGrainTexture() {
  return useMemo(() => {
    const size = 256;
    const cv = document.createElement("canvas");
    cv.width = size; cv.height = size;
    const g = cv.getContext("2d");
    if (!g) return null;
    const img = g.createImageData(size, size);
    let seed = 20261220; // fixed seed: the same fine grain every time, no Math.random in render
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = 150 + (seed >>> 24) % 90;
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
  }, []);
}

function Lacquer({ color, grain, rough = 0.42 }: { color: string; grain: THREE.Texture | null; rough?: number }) {
  return (
    <meshPhysicalMaterial color={color} roughness={rough} roughnessMap={grain} bumpMap={grain} bumpScale={0.6}
      clearcoat={1} clearcoatRoughness={0.16} envMapIntensity={1.15} />
  );
}

function Metal() {
  return <meshStandardMaterial color={C.metal} metalness={1} roughness={0.22} envMapIntensity={1.4} />;
}

function Clock({ input, onReady }: { input: React.RefObject<Input>; onReady: () => void }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const card = useRef<THREE.Group>(null);
  const minute = useRef<THREE.Group>(null);
  const hour = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.MeshStandardMaterial>(null);
  const cardTex = useCardTexture();
  const grain = useGrainTexture();
  const told = useRef(false);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const { px, py } = input.current;
    const { punch, sweep, turn } = clockState;
    if (!told.current) { told.current = true; onReady(); }
    const k = 1 - Math.pow(0.002, dt);
    const r = root.current;
    if (r) {
      const yaw = THREE.MathUtils.lerp(HERO_YAW, SCENE_YAW, smooth(turn)) + px * 0.3;
      r.rotation.y += (yaw - r.rotation.y) * k;
      r.rotation.x += ((0.07 - py * 0.16) - r.rotation.x) * k;
      r.position.y = Math.sin(t * 0.8) * 0.05;
    }
    // the body squashes a touch as the card hits the bottom of the slot
    const hit = Math.sin(clamp01((punch - 0.72) / 0.28) * Math.PI);
    if (body.current) body.current.scale.set(1 + hit * 0.02, 1 - hit * 0.035, 1 + hit * 0.02);
    if (card.current) {
      card.current.position.y = THREE.MathUtils.lerp(CARD_REST, CARD_IN, smooth(punch)) + (1 - punch) * Math.sin(t * 1.4) * 0.025;
      card.current.rotation.z = (1 - punch) * Math.sin(t * 0.9) * 0.02;
    }
    const s = smooth(sweep);
    if (minute.current) minute.current.rotation.z = THREE.MathUtils.lerp(-t * 0.35, MINUTE_AT_END - (1 - s) * SPIN_TURNS * Math.PI * 2, s);
    if (hour.current) hour.current.rotation.z = THREE.MathUtils.lerp(-t * 0.03 - 1.1, HOUR_AT_END, s);
    if (lamp.current) lamp.current.emissiveIntensity = 0.35 + s * 3.2;
  });

  return (
    <group ref={root} rotation={[0.07, HERO_YAW, 0]}>
      <group ref={body}>
        <RoundedBox args={[2.3, 2.9, 1.35]} radius={0.3} smoothness={8}><Lacquer color={C.body} grain={grain} /></RoundedBox>
        {/* hi-vis plinth */}
        <RoundedBox args={[2.5, 0.5, 1.55]} radius={0.16} smoothness={6} position={[0, -1.32, 0]}><Lacquer color={C.vest} grain={grain} rough={0.34} /></RoundedBox>
        {/* slot: a dark recess with a metal lip either side */}
        <mesh position={[0, SLOT_Y + 0.004, 0.1]}><boxGeometry args={[1.36, 0.02, 0.2]} /><meshStandardMaterial color="#070605" roughness={1} /></mesh>
        <mesh position={[0, SLOT_Y + 0.02, 0.24]}><boxGeometry args={[1.5, 0.045, 0.06]} /><Metal /></mesh>
        <mesh position={[0, SLOT_Y + 0.02, -0.04]}><boxGeometry args={[1.5, 0.045, 0.06]} /><Metal /></mesh>
        {/* the lamp: glows when the check has run */}
        <mesh position={[0.82, 1.12, 0.68]}>
          <sphereGeometry args={[0.07, 24, 24]} />
          <meshStandardMaterial ref={lamp} color={C.rim} emissive={C.rim} emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
        {/* face */}
        <group position={[0, 0.18, 0.68]}>
          <mesh><torusGeometry args={[0.8, 0.07, 24, 96]} /><Metal /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.78, 0.78, 0.06, 96]} /><meshPhysicalMaterial color={C.ink} roughness={0.55} clearcoat={0.4} clearcoatRoughness={0.3} /></mesh>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const major = i % 3 === 0;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0.04]} rotation={[0, 0, -a]}>
                <boxGeometry args={[major ? 0.05 : 0.025, major ? 0.16 : 0.09, 0.02]} />
                <meshStandardMaterial color={major ? C.vest : C.body} roughness={0.5} />
              </mesh>
            );
          })}
          <group ref={hour} position={[0, 0, 0.06]}>
            <mesh position={[0, 0.17, 0]}><boxGeometry args={[0.075, 0.42, 0.025]} /><meshStandardMaterial color={C.body} roughness={0.4} /></mesh>
          </group>
          <group ref={minute} position={[0, 0, 0.09]}>
            <mesh position={[0, 0.25, 0]}><boxGeometry args={[0.05, 0.62, 0.025]} /><meshStandardMaterial color={C.vest} emissive={C.vest} emissiveIntensity={0.3} roughness={0.4} /></mesh>
          </group>
          <mesh position={[0, 0, 0.11]}><sphereGeometry args={[0.06, 24, 24]} /><Metal /></mesh>
          {/* glass */}
          <mesh position={[0, 0, 0.13]}>
            <circleGeometry args={[0.76, 64]} />
            <meshPhysicalMaterial color="#ffffff" transparent opacity={0.1} roughness={0.02} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={2.2} />
          </mesh>
        </group>
      </group>
      {/* the punch card */}
      <group ref={card} position={[0, CARD_REST, 0.1]}>
        <RoundedBox args={[1.08, 1.62, 0.035]} radius={0.015} smoothness={2}>
          <meshStandardMaterial color="#fbfaf4" roughness={0.8} />
        </RoundedBox>
        {cardTex && (
          <mesh position={[0, 0, 0.019]}><planeGeometry args={[1.04, 1.56]} /><meshStandardMaterial map={cardTex} roughness={0.85} /></mesh>
        )}
      </group>
    </group>
  );
}

/** The light: a few soft panels the lacquer and metal can reflect. Rendered once into a small cube map. */
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#3a2c10"]} />
      <Lightformer form="rect" intensity={5} color="#fff6e0" position={[-4, 5, 4]} scale={[7, 5, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3.2} color="#ffb000" position={[6, 1, -3]} scale={[3, 8, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 2, 8]} scale={[10, 1.2, 1]} target={[0, 0, 0]} />
      <Lightformer form="ring" intensity={4} color="#ff9a1f" position={[-5, -1, -6]} scale={5} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.4} color="#ffd98a" position={[0, -6, 2]} scale={[12, 6, 1]} target={[0, 0, 0]} />
    </Environment>
  );
}

/** The canvas. `onReady` fires after the first frame so the static picture can step aside without a blank gap. */
export default function ClockScene({ onReady }: { onReady: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<Input>({ px: 0, py: 0 });
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      input.current.px = (e.clientX / window.innerWidth) * 2 - 1;
      input.current.py = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => {
      window.removeEventListener("pointermove", move);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={wrap} className="clock-canvas">
      {/* the clock is only decoration: clicks go through it to the buttons it flies over */}
      <Canvas
        style={{ pointerEvents: "none" }}
        frameloop={visible ? "always" : "never"}
        // the scroll scene enlarges the clock up to 1.5x with a CSS scale: draw it sharp enough for that, and measure its
        // unscaled size (offsetSize), or the canvas grows a second time and its right side is cut off
        dpr={Math.min(3, window.devicePixelRatio * 1.5)}
        resize={{ offsetSize: true }}
        camera={{ position: [0, 0.6, 8.2], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      >
        <Studio />
        <directionalLight position={[-3, 5, 5]} intensity={1.5} color="#fff3da" />
        <group position={[0, -0.36, 0]} scale={0.92}>
          <Clock input={input} onReady={onReady} />
        </group>
        <ContactShadows position={[0, -1.83, 0]} opacity={0.5} scale={8} blur={2.8} far={3} color="#5a3a00" />
      </Canvas>
    </div>
  );
}
