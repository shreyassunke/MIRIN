import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Gender } from "../../lib/body";
import { REGION_LABEL, type RegionId } from "../../lib/muscleRegions";
import { PHYSIQUE_STAGE_CLASS } from "./constants";
import type { PhysiqueControl, PhysiqueGesture, PhysiqueRole, Slot } from "./gesture";
import {
  classifyFigureRegion,
  clampPhysiquePan,
  clampPhysiqueZoom,
  fitPhysiqueCamera,
  loadPhysiqueSource,
  paintFigureMesh,
  panToHoldZoomAnchor,
  physiqueWorldPerPixel,
  preparePhysique,
  visibleEnvelope,
  type PhysiqueEnvelope,
  type PhysiqueKind,
  type PhysiqueMesh,
} from "./loadBody";

const TAP_PX = 12;
const FOV = 26;
/** Past the fitted framing, an up or down drag slides the figure. */
const INSPECT_ZOOM = 1.08;
/** One grey for the whole figure. Selection is a lighter step of the same tone. */
const BASE = new THREE.Color("#7a7a7a");
const SELECTED = new THREE.Color("#b4b4b4");
const SELECTED_EMISSIVE = new THREE.Color("#ffffff");
const NO_EMISSIVE = new THREE.Color(0x000000);

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function paintMuscle(entry: PhysiqueMesh, selected: RegionId | null) {
  const mat = entry.mesh.material;
  if (!(mat instanceof THREE.MeshStandardMaterial)) return;
  const on = entry.regionId !== null && entry.regionId === selected;
  mat.color.copy(on ? SELECTED : BASE);
  mat.emissive.copy(on ? SELECTED_EMISSIVE : NO_EMISSIVE);
  mat.emissiveIntensity = on ? 0.04 : 0;
}

export function PhysiqueCanvas({
  gender,
  selected,
  onSelect,
  onError,
  gestureRef,
  controlRef,
}: {
  gender: Gender;
  selected: RegionId | null;
  onSelect: (id: RegionId | null) => void;
  onError?: () => void;
  /** When set, the parent plot owns the pointer stream and forwards hits. */
  gestureRef?: Slot<PhysiqueGesture | null>;
  controlRef?: Slot<PhysiqueControl | null>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const musclesRef = useRef<PhysiqueMesh[]>([]);
  const kindRef = useRef<PhysiqueKind>("anatomy");
  const envelopeRef = useRef<PhysiqueEnvelope | null>(null);
  const restRef = useRef<THREE.Object3D | null>(null);
  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  const renderRef = useRef<() => void>(() => {});
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [ownsGesture, setOwnsGesture] = useState(false);

  selectedRef.current = selected;
  onSelectRef.current = onSelect;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let raf = 0;
    setOwnsGesture(false);
    let yaw = 0.18;
    let targetYaw = yaw;
    let zoom = 1;
    let targetZoom = 1;
    let panX = 0;
    let panY = 0;
    let targetPanX = 0;
    let targetPanY = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const ownedMats: THREE.MeshStandardMaterial[] = [];
    const reduced = prefersReducedMotion();
    const pointers = new Map<number, { x: number; y: number }>();
    let gestureLock = false;

    const drag = {
      id: -1,
      x: 0,
      y: 0,
      lastX: 0,
      lastY: 0,
      yaw: 0,
      captured: false,
      discarded: false,
      mode: "none" as "none" | "yaw" | "pan" | "pass",
    };
    const pinch = {
      active: false,
      startDist: 0,
      startZoom: 1,
      lastX: 0,
      lastY: 0,
      lastZoom: 1,
    };

    let renderer: THREE.WebGLRenderer | null = null;

    const visible = () => host.clientWidth >= 2 && host.clientHeight >= 2;

    const releaseRenderer = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (!renderer) return;
      const canvas = renderer.domElement;
      renderer.dispose();
      renderer = null;
      canvas.remove();
    };

    const ensureRenderer = () => {
      if (renderer || !visible()) return;
      const next = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        stencil: false,
        depth: true,
      });
      next.setClearColor(0x0a0a0a, 0);
      next.outputColorSpace = THREE.SRGBColorSpace;
      next.toneMapping = THREE.ACESFilmicToneMapping;
      next.toneMappingExposure = 1.14;
      const canvas = next.domElement;
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.touchAction = "pan-y";
      canvas.tabIndex = -1;
      canvas.setAttribute("aria-hidden", "true");
      host.appendChild(canvas);
      renderer = next;
    };

    const scene = new THREE.Scene();
    scene.background = null;
    const key = new THREE.DirectionalLight(0xffffff, 1.08);
    key.position.set(0.2, 1.7, 2.2);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xf0f0f0, 0.68);
    fill.position.set(-1.5, 0.6, 1.4);
    scene.add(fill);
    const front = new THREE.DirectionalLight(0xe8e8e8, 0.55);
    front.position.set(0, 0.25, 2.7);
    scene.add(front);
    const rim = new THREE.DirectionalLight(0xffffff, 0.32);
    rim.position.set(0.1, 1.0, -1.8);
    scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a1a, 0.48));
    scene.add(new THREE.AmbientLight(0xb0b0b0, 0.52));

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
    // Hinge sits on the vertical line through the current view, so a turn
    // spins the figure around that frame instead of the body's original center.
    const hinge = new THREE.Group();
    const pivot = new THREE.Group();
    pivot.rotation.order = "YXZ";
    hinge.add(pivot);
    scene.add(hinge);
    let envelope: PhysiqueEnvelope | null = null;

    const applyPivot = () => {
      hinge.position.set(panX, 0, 0);
      hinge.rotation.y = yaw;
      pivot.position.set(-panX, 0, 0);
      pivot.rotation.set(0, 0, 0);
    };

    const render = () => {
      if (!renderer || !visible()) return;
      renderer.render(scene, camera);
    };
    renderRef.current = render;

    const applyFit = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w < 2 || h < 2) return;
      if (envelope) {
        fitPhysiqueCamera(camera, envelope, w, h, zoom, { x: panX, y: panY });
      }
    };

    const inspecting = () => targetZoom > INSPECT_ZOOM;

    const delegated = gestureRef != null;

    const capture = (pointerId: number) => {
      if (delegated) {
        controlRef?.current?.claim(pointerId);
        return;
      }
      try {
        host.setPointerCapture(pointerId);
      } catch {
        /* pointer already released */
      }
    };

    const setTouchAction = (lock: boolean) => {
      const action = lock ? "none" : "pan-y";
      if (renderer) renderer.domElement.style.touchAction = action;
      host.style.touchAction = action;
      if (host.parentElement) host.parentElement.style.touchAction = action;
      if (lock === gestureLock) return;
      gestureLock = lock;
      setOwnsGesture(lock);
      controlRef?.current?.touchLock(lock);
    };

    const clampTargets = () => {
      targetZoom = clampPhysiqueZoom(targetZoom);
      if (!envelope) return;
      const next = clampPhysiquePan(
        { x: targetPanX, y: targetPanY },
        envelope,
        targetZoom,
      );
      targetPanX = next.x;
      targetPanY = next.y;
      setTouchAction(targetZoom > INSPECT_ZOOM);
    };

    const kick = () => {
      if (raf) return;
      const loop = () => {
        raf = 0;
        clampTargets();
        const tracking =
          pinch.active || (drag.captured && drag.mode === "pan");
        if (reduced) {
          yaw = targetYaw;
          zoom = targetZoom;
          panX = targetPanX;
          panY = targetPanY;
        } else {
          yaw += (targetYaw - yaw) * 0.18;
          if (tracking) {
            zoom = targetZoom;
            panX = targetPanX;
            panY = targetPanY;
          } else {
            zoom += (targetZoom - zoom) * 0.22;
            panX += (targetPanX - panX) * 0.28;
            panY += (targetPanY - panY) * 0.28;
          }
        }
        applyPivot();
        applyFit();
        render();
        setTouchAction(inspecting());
        const still =
          Math.abs(targetYaw - yaw) < 0.0004 &&
          Math.abs(targetZoom - zoom) < 0.0008 &&
          Math.abs(targetPanX - panX) < 0.0004 &&
          Math.abs(targetPanY - panY) < 0.0004;
        if (!still) raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    };

    const fit = () => {
      if (!visible()) {
        releaseRenderer();
        return;
      }
      ensureRenderer();
      if (!renderer) return;
      const w = host.clientWidth;
      const h = host.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      if (envelope) {
        fitPhysiqueCamera(camera, envelope, w, h, zoom, { x: panX, y: panY });
      } else {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      render();
    };

    const pick = (clientX: number, clientY: number) => {
      const rect = host.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const figure = kindRef.current === "figure";
      const targets = musclesRef.current
        .filter((m) => m.mesh.visible)
        .map((m) => m.mesh);
      const hits = raycaster.intersectObjects(targets, false);
      const hit = hits[0];
      if (!hit || !(hit.object instanceof THREE.Mesh)) {
        onSelectRef.current(null);
        return;
      }
      if (figure) {
        const env = envelopeRef.current;
        const rest = restRef.current;
        if (!env || !rest) return;
        const local = hit.point.clone();
        rest.worldToLocal(local);
        const region = classifyFigureRegion(local, env);
        if (region) onSelectRef.current(region);
        return;
      }
      const muscle = musclesRef.current.find((m) => m.mesh === hit.object);
      if (!muscle?.regionId) return;
      onSelectRef.current(muscle.regionId);
    };

    const probe = (clientX: number, clientY: number) => {
      const rect = host.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return false;
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const targets = musclesRef.current
        .filter((entry) => entry.mesh.visible)
        .map((entry) => entry.mesh);
      return raycaster.intersectObjects(targets, false).length > 0;
    };

    const panByPixels = (dx: number, dy: number) => {
      if (!envelope) return;
      const rect = host.getBoundingClientRect();
      const scale = physiqueWorldPerPixel(
        envelope,
        rect.width,
        rect.height,
        targetZoom,
        FOV,
      );
      // A finger moving right or down carries the figure with it.
      targetPanX -= dx * scale.x;
      targetPanY += dy * scale.y;
      clampTargets();
    };

    const zoomAbout = (nextZoom: number, clientX: number, clientY: number) => {
      const to = clampPhysiqueZoom(nextZoom);
      if (envelope) {
        const rect = host.getBoundingClientRect();
        const w = Math.max(rect.width, 1);
        const h = Math.max(rect.height, 1);
        const nx = ((clientX - rect.left) / w - 0.5) * 2;
        const ny = (0.5 - (clientY - rect.top) / h) * 2;
        const shifted = panToHoldZoomAnchor(
          { x: targetPanX, y: targetPanY },
          targetZoom,
          to,
          nx,
          ny,
          w,
          h,
          envelope,
          FOV,
        );
        targetPanX = shifted.x;
        targetPanY = shifted.y;
      }
      targetZoom = to;
      clampTargets();
      kick();
    };

    const pinchSample = () => {
      if (pointers.size < 2) return null;
      const [a, b] = [...pointers.values()];
      return {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
      };
    };

    const beginPinch = () => {
      const sample = pinchSample();
      if (!sample) return;
      pinch.active = true;
      pinch.startDist = sample.dist;
      pinch.startZoom = targetZoom;
      pinch.lastZoom = targetZoom;
      pinch.lastX = sample.x;
      pinch.lastY = sample.y;
      drag.id = -1;
      drag.mode = "none";
      drag.discarded = true;
      drag.captured = false;
    };

    const onPointerDown = (e: PointerEvent): PhysiqueRole => {
      if (e.button !== 0 && e.pointerType === "mouse") return "pass";
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size >= 2) {
        e.preventDefault();
        beginPinch();
        capture(e.pointerId);
        return "figure";
      }
      drag.id = e.pointerId;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.yaw = targetYaw;
      drag.captured = false;
      drag.discarded = false;
      // Empty chart belongs to the scrub. A hit on the body still turns.
      if (delegated && !probe(e.clientX, e.clientY)) {
        drag.mode = "pass";
        return "pass";
      }
      drag.mode = "none";
      return "figure";
    };

    const onPointerMove = (e: PointerEvent): PhysiqueRole => {
      const point = pointers.get(e.pointerId);
      if (point) {
        point.x = e.clientX;
        point.y = e.clientY;
      }
      if (drag.mode === "pass" && drag.id === e.pointerId && !pinch.active) {
        return "pass";
      }
      if (pinch.active && pointers.size >= 2) {
        e.preventDefault();
        const sample = pinchSample();
        if (!sample) return "figure";
        if (pinch.startDist > 10) {
          const nextZoom = pinch.startZoom * (sample.dist / pinch.startDist);
          if (Math.abs(nextZoom - pinch.lastZoom) > 0.0001) {
            zoomAbout(nextZoom, sample.x, sample.y);
            pinch.lastZoom = targetZoom;
          }
        }
        panByPixels(sample.x - pinch.lastX, sample.y - pinch.lastY);
        pinch.lastX = sample.x;
        pinch.lastY = sample.y;
        kick();
        return "figure";
      }
      if (drag.id !== e.pointerId) return "pass";
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.captured) {
        if (Math.hypot(dx, dy) <= TAP_PX) return "figure";
        // A vertical drag at the fitted framing still scrolls the page.
        // Sideways always turns, including after a zoom and a pan. Once
        // zoomed in, an up or down drag slides the figure.
        if (!inspecting() && Math.abs(dy) >= Math.abs(dx)) {
          drag.discarded = true;
          return "figure";
        }
        drag.captured = true;
        drag.mode = Math.abs(dx) > Math.abs(dy) ? "yaw" : "pan";
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        capture(e.pointerId);
        if (drag.mode === "pan") setTouchAction(true);
      }
      if (drag.discarded || drag.mode === "none") return "figure";
      e.preventDefault();
      if (drag.mode === "pan") {
        panByPixels(e.clientX - drag.lastX, e.clientY - drag.lastY);
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        kick();
        return "figure";
      }
      const rect = host.getBoundingClientRect();
      targetYaw = drag.yaw + (dx / Math.max(rect.width, 1)) * Math.PI * 1.6;
      kick();
      return "figure";
    };

    const onPointerUp = (e: PointerEvent): PhysiqueRole => {
      const wasPinch = pinch.active;
      const wasPass = drag.mode === "pass" && drag.id === e.pointerId;
      pointers.delete(e.pointerId);
      if (host.hasPointerCapture(e.pointerId)) {
        host.releasePointerCapture(e.pointerId);
      }
      if (pointers.size >= 2) {
        beginPinch();
        return "figure";
      }
      if (wasPinch) {
        pinch.active = false;
        if (pointers.size === 1 && inspecting()) {
          const remaining = [...pointers.entries()][0];
          if (remaining) {
            const [id, point] = remaining;
            drag.id = id;
            drag.x = point.x;
            drag.y = point.y;
            drag.lastX = point.x;
            drag.lastY = point.y;
            drag.mode = "pan";
            drag.captured = true;
            drag.discarded = false;
            capture(id);
          }
          return "figure";
        }
        drag.id = -1;
        drag.mode = "none";
        drag.discarded = true;
        drag.captured = false;
        return "pass";
      }
      if (wasPass) {
        drag.id = -1;
        drag.mode = "none";
        drag.captured = false;
        drag.discarded = false;
        return "pass";
      }
      if (drag.id !== e.pointerId) return "pass";
      const captured = drag.captured;
      const discarded = drag.discarded;
      const startX = drag.x;
      const startY = drag.y;
      drag.id = -1;
      drag.mode = "none";
      drag.captured = false;
      if (captured || discarded) return "pass";
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > TAP_PX) return "pass";
      pick(e.clientX, e.clientY);
      return "pass";
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomAbout(targetZoom * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (pinch.active || drag.captured) e.preventDefault();
    };

    applyPivot();
    const stage = host.parentElement;
    const onOutside = (e: PointerEvent) => {
      if (host.clientWidth < 2 || selectedRef.current === null) return;
      if (stage && e.target instanceof Node && stage.contains(e.target)) return;
      // The chart beside the figure is the reading of the selection, not a dismiss.
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest("[data-physique-metric]")
      ) {
        return;
      }
      onSelectRef.current(null);
    };
    window.addEventListener("pointerdown", onOutside);
    if (gestureRef) {
      gestureRef.current = {
        down: onPointerDown,
        move: onPointerMove,
        up: onPointerUp,
        wheel: onWheel,
        tap: pick,
        blocksScroll: () => pinch.active || drag.captured,
      };
    } else {
      host.addEventListener("pointerdown", onPointerDown);
      host.addEventListener("pointermove", onPointerMove);
      host.addEventListener("pointerup", onPointerUp);
      host.addEventListener("pointercancel", onPointerUp);
      host.addEventListener("wheel", onWheel, { passive: false });
      host.addEventListener("touchmove", onTouchMove, { passive: false });
    }

    let loadStarted = false;
    const startLoad = () => {
      if (loadStarted || !visible()) return;
      loadStarted = true;
      void loadPhysiqueSource(gender)
        .then((source) => {
        if (cancelled) return;
        const prepared = preparePhysique(source, gender);
        kindRef.current = prepared.kind;
        for (const entry of prepared.muscles) {
          const mat = new THREE.MeshStandardMaterial({
            // Vertex color is the grey. A tinted material.color would multiply it darker.
            color:
              prepared.kind === "figure"
                ? new THREE.Color("#ffffff")
                : BASE.clone(),
            roughness: prepared.kind === "figure" ? 0.62 : 0.52,
            metalness: 0.03,
            envMapIntensity: 0.18,
            vertexColors: prepared.kind === "figure",
          });
          ownedMats.push(mat);
          entry.mesh.material = mat;
        }
        musclesRef.current = prepared.muscles;
        if (prepared.kind === "figure") {
          prepared.root.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return;
            if (prepared.muscles.some((entry) => entry.mesh === obj)) return;
            const mat = new THREE.MeshStandardMaterial({
              color: BASE.clone(),
              roughness: 0.62,
              metalness: 0.03,
            });
            ownedMats.push(mat);
            obj.material = mat;
          });
        }
        const yaw0 = hinge.rotation.y;
        hinge.rotation.set(0, 0, 0);
        hinge.position.set(0, 0, 0);
        pivot.position.set(0, 0, 0);
        pivot.rotation.set(0, 0, 0);
        pivot.add(prepared.root);
        pivot.updateWorldMatrix(true, true);
        envelope = visibleEnvelope(pivot);
        envelopeRef.current = envelope;
        restRef.current = pivot;
        if (prepared.kind === "figure") {
          for (const entry of prepared.muscles) {
            paintFigureMesh(
              entry,
              selectedRef.current,
              envelope,
              pivot,
              BASE,
              SELECTED,
            );
          }
        } else {
          for (const entry of prepared.muscles) {
            paintMuscle(entry, selectedRef.current);
          }
        }
        hinge.rotation.y = yaw0;
        setStatus("ready");
        fit();
        kick();
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
        onError?.();
      });
    };

    const onResize = () => {
      if (!visible()) {
        releaseRenderer();
        return;
      }
      startLoad();
      fit();
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(host);
    onResize();

    return () => {
      cancelled = true;
      setOwnsGesture(false);
      observer.disconnect();
      window.removeEventListener("pointerdown", onOutside);
      if (gestureRef) gestureRef.current = null;
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerup", onPointerUp);
      host.removeEventListener("pointercancel", onPointerUp);
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("touchmove", onTouchMove);
      if (raf) cancelAnimationFrame(raf);
      musclesRef.current = [];
      kindRef.current = "anatomy";
      envelopeRef.current = null;
      restRef.current = null;
      renderRef.current = () => {};
      for (const mat of ownedMats) mat.dispose();
      releaseRenderer();
    };
  }, [gender, onError, gestureRef, controlRef]);

  useEffect(() => {
    const env = envelopeRef.current;
    const rest = restRef.current;
    if (kindRef.current === "figure" && env && rest) {
      for (const entry of musclesRef.current) {
        paintFigureMesh(entry, selected, env, rest, BASE, SELECTED);
      }
    } else {
      for (const entry of musclesRef.current) {
        paintMuscle(entry, selected);
      }
    }
    renderRef.current();
  }, [selected]);

  return (
    <div
      className={PHYSIQUE_STAGE_CLASS}
      style={{
        touchAction: ownsGesture ? "none" : "pan-y",
        pointerEvents: gestureRef ? "none" : undefined,
      }}
      role="img"
      aria-label={
        selected
          ? `${gender === "female" ? "Female physique" : "Physique"}, ${REGION_LABEL[selected]} selected. Tap empty space for overall volume. Pinch to zoom in or out. Drag sideways to turn the figure, including after moving it. Drag with two fingers to move it. Once zoomed in, drag up or down to slide it.`
          : `${gender === "female" ? "Female physique" : "Physique"}. Pinch to zoom in or out. Drag sideways to turn the figure, including after moving it. Drag with two fingers to move it up, down, left, or right. Once zoomed in, drag up or down to slide it. Tap a muscle for its volume.`
      }
      data-physique-status={status}
      data-physique-gender={gender}
    >
      <div
        ref={hostRef}
        className="absolute inset-0"
        style={{ touchAction: ownsGesture ? "none" : "pan-y" }}
      />
      {status === "loading" && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-muted">
          Loading figure…
        </p>
      )}
      {status === "error" && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-[13px] leading-relaxed text-muted">
          The figure could not load.
        </p>
      )}
    </div>
  );
}
