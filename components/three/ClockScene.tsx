"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

/* The 3D signature object (DESIGN-GUIDE section 6): a punch card dropping into a time clock.
   Soft clay, warm amber rim light, slow drift, leans toward the cursor, the card slides further in as you scroll. */

const C = { stock: "#fbf3e1", ink: "#15130f", vest: "#ffd43b", flag: "#b42318", rim: "#ffb000" };
const DROP_S = 1.6; // the card has landed by 1.6 s (every intro piece is still by 2.5 s)
const SLOT_Y = 1.42;

interface Input { px: number; py: number; scroll: number }

/** Card face drawn on a canvas: yellow header band, punched rows, one red stamp. No words, so nothing to translate. */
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
    g.save(); g.translate(300, 690); g.rotate(-0.12);
    g.strokeStyle = C.flag; g.lineWidth = 12; g.strokeRect(-150, -42, 300, 84);
    g.fillStyle = C.flag; g.fillRect(-118, -12, 236, 24);
    g.restore();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);
}

function Clay({ color, rough = 0.62 }: { color: string; rough?: number }) {
  return <meshPhysicalMaterial color={color} roughness={rough} clearcoat={0.35} clearcoatRoughness={0.5} sheen={0.6} sheenColor={C.rim} sheenRoughness={0.6} />;
}

function Clock({ input, onReady }: { input: React.RefObject<Input>; onReady: () => void }) {
  const root = useRef<THREE.Group>(null);
  const card = useRef<THREE.Group>(null);
  const big = useRef<THREE.Mesh>(null);
  const small = useRef<THREE.Mesh>(null);
  const floaters = useRef<THREE.Group>(null);
  const tex = useCardTexture();
  const t0 = useRef<number | null>(null);
  const told = useRef(false);

  useFrame(({ clock }, dt) => {
    const now = clock.elapsedTime;
    if (t0.current === null) t0.current = now;
    const t = now - t0.current;
    const { px, py, scroll } = input.current;
    if (!told.current) { told.current = true; onReady(); }
    const r = root.current;
    if (r) {
      const k = 1 - Math.pow(0.002, dt);
      r.rotation.y += ((-0.38 + px * 0.35 + scroll * 0.6) - r.rotation.y) * k;
      r.rotation.x += ((0.06 - py * 0.18) - r.rotation.x) * k;
      r.position.y = Math.sin(t * 0.8) * 0.06;
    }
    const c = card.current;
    if (c) {
      // drop with a little settle, then bob; scrolling pushes the card down into the slot
      const p = Math.min(1, t / DROP_S);
      const drop = 1 - Math.pow(1 - p, 3);
      const settle = p < 1 ? 0 : Math.sin((t - DROP_S) * 1.4) * 0.03;
      const land = SLOT_Y + 0.34 - Math.min(scroll, 1) * 0.4;
      c.position.y = THREE.MathUtils.lerp(4.6, land, drop) + settle;
      c.rotation.z = (1 - drop) * 0.35;
    }
    if (big.current) big.current.rotation.z = -t * 0.35;
    if (small.current) small.current.rotation.z = -t * 0.05 - 1.1;
    if (floaters.current) floaters.current.rotation.y = t * 0.12;
  });

  return (
    <group ref={root} rotation={[0.06, -0.38, 0]}>
      {/* body */}
      <RoundedBox args={[2.3, 2.9, 1.35]} radius={0.24} smoothness={6}><Clay color={C.stock} /></RoundedBox>
      {/* hi-vis band */}
      <RoundedBox args={[2.34, 0.42, 1.39]} radius={0.12} position={[0, -0.95, 0]}><Clay color={C.vest} rough={0.5} /></RoundedBox>
      {/* slot on top */}
      <mesh position={[0, SLOT_Y + 0.02, 0.1]}><boxGeometry args={[1.35, 0.06, 0.16]} /><meshStandardMaterial color={C.ink} roughness={0.9} /></mesh>
      {/* face */}
      <group position={[0, 0.3, 0.69]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.72, 0.72, 0.08, 64]} /><Clay color={C.ink} rough={0.4} /></mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[Math.sin((i / 12) * Math.PI * 2) * 0.58, Math.cos((i / 12) * Math.PI * 2) * 0.58, 0.05]}>
            <sphereGeometry args={[i % 3 === 0 ? 0.045 : 0.025, 12, 12]} />
            <meshStandardMaterial color={C.stock} />
          </mesh>
        ))}
        <mesh ref={big} position={[0, 0, 0.07]}><boxGeometry args={[0.05, 0.9, 0.03]} /><meshStandardMaterial color={C.vest} emissive={C.vest} emissiveIntensity={0.25} /></mesh>
        <mesh ref={small} position={[0, 0, 0.09]}><boxGeometry args={[0.07, 0.6, 0.03]} /><meshStandardMaterial color={C.stock} /></mesh>
      </group>
      {/* the punch card */}
      <group ref={card} position={[0, 4.6, 0.1]}>
        <RoundedBox args={[1.08, 1.62, 0.035]} radius={0.015} smoothness={2}>
          <meshStandardMaterial attach="material" color="#fbfaf4" roughness={0.8} />
        </RoundedBox>
        {tex && (
          <mesh position={[0, 0, 0.019]}><planeGeometry args={[1.04, 1.56]} /><meshStandardMaterial map={tex} roughness={0.85} /></mesh>
        )}
      </group>
      {/* small clay pieces drifting around, like stray stamps and pins on a break-room board */}
      <group ref={floaters}>
        <mesh position={[-1.9, 1.5, 0.4]} rotation={[0.4, 0.2, 0.9]}><capsuleGeometry args={[0.16, 0.42, 8, 16]} /><Clay color={C.vest} /></mesh>
        <mesh position={[1.85, -0.2, 0.8]}><sphereGeometry args={[0.22, 32, 32]} /><Clay color={C.flag} rough={0.45} /></mesh>
        <RoundedBox args={[0.38, 0.38, 0.38]} radius={0.1} position={[-1.7, -1.3, 0.9]} rotation={[0.5, 0.6, 0.2]}><Clay color={C.ink} rough={0.4} /></RoundedBox>
      </group>
    </group>
  );
}

/** The canvas. `onReady` fires after the first frame so the static picture can step aside without a blank gap. */
export default function ClockScene({ onReady }: { onReady: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<Input>({ px: 0, py: 0, scroll: 0 });
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      input.current.px = (e.clientX / window.innerWidth) * 2 - 1;
      input.current.py = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const scroll = () => { input.current.scroll = Math.min(1.5, window.scrollY / window.innerHeight); };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={wrap} className="clock-canvas">
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.9, 8.1], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      >
        <hemisphereLight args={["#fff4d1", "#b88a1c", 0.9]} />
        <directionalLight position={[-3, 4, 5]} intensity={1.7} color="#fff7e6" />
        <pointLight position={[3.2, 1.6, -2.6]} intensity={42} distance={14} color={C.rim} />
        <pointLight position={[-3.4, -1, -2]} intensity={18} distance={12} color={C.rim} />
        <group position={[0, -0.45, 0]}>
          <Clock input={input} onReady={onReady} />
        </group>
        <ContactShadows position={[0, -2.2, 0]} opacity={0.35} scale={7} blur={2.6} far={3} color="#6b4e00" />
      </Canvas>
    </div>
  );
}
