import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Bounds } from "@react-three/drei";
import type { BoundingSphere } from "./three";

// The camera is fitted to the real bounding box of whatever got rendered,
// measured by drei's <Bounds>, rather than to a radius this file guessed.
// That is what lets agents E and F change their internal scales without the
// shell having to know. Remounting <Bounds> (via `key`) refits.

/** Applies an explicit framing sphere (agent E's `trajectoryFraming`). */
export function FrameToSphere({ sphere }: { sphere: BoundingSphere }) {
  const camera = useThree((st) => st.camera);
  const controls = useThree((st) => st.controls) as
    | { target: { set: (x: number, y: number, z: number) => void }; update: () => void }
    | null;
  const key = `${sphere.center.join(",")}|${sphere.radius}`;
  useEffect(() => {
    const [cx, cy, cz] = sphere.center;
    const d = sphere.radius * 2.5;
    camera.position.set(cx + d * 0.62, cy + d * 0.42, cz + d * 0.74);
    if ("near" in camera) {
      camera.near = Math.max(0.01, sphere.radius / 100);
      camera.far = sphere.radius * 40;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(cx, cy, cz);
    controls?.target.set(cx, cy, cz);
    controls?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, camera, controls]);
  return null;
}

export function FitOnChange({
  signature,
  active,
  margin = 1.25,
  children,
}: {
  signature: string;
  /** false while a component drives the camera itself */
  active: boolean;
  margin?: number;
  children: React.ReactNode;
}) {
  if (!active) return <group>{children}</group>;
  return (
    <Bounds key={signature} fit clip observe margin={margin}>
      {children}
    </Bounds>
  );
}
