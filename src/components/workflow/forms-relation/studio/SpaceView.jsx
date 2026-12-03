import { useEffect, useRef, useState } from "react";
import { Box, Maximize, RotateCcw } from "lucide-react";
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Fog,
  GridHelper,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { functions } from "./model";

function stack(scene, x, color) {
  const group = new Group();
  group.position.x = x;
  scene.add(group);
  const layers = [];
  for (let index = 0; index < 4; index++) {
    const geo = new BoxGeometry(1.7, 0.14, 1.14);
    const top = index === 3;
    const mesh = new Mesh(
      geo,
      new MeshStandardMaterial({
        color: top ? color : "#345275",
        roughness: 0.39,
        metalness: 0.16,
        emissive: top ? new Color(color).multiplyScalar(0.22) : "#070c16",
        emissiveIntensity: 0.52,
      }),
    );
    mesh.add(
      new LineSegments(
        new EdgesGeometry(geo),
        new LineBasicMaterial({ color: top ? color : "#4c678f" }),
      ),
    );
    group.add(mesh);
    layers.push(mesh);
  }
  return layers;
}

export default function SpaceView({ edge }) {
  const host = useRef(null);
  const sceneRef = useRef(null);
  const [spacing, setSpacing] = useState(45);
  const [available, setAvailable] = useState(true);
  const [large, setLarge] = useState(false);
  const needsAttention = Boolean(edge.review);
  const accent = functions[edge.function].color;

  useEffect(() => {
    const container = host.current;
    let renderer;
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      const update = requestAnimationFrame(() => setAvailable(false));
      return () => cancelAnimationFrame(update);
    }
    const update = requestAnimationFrame(() => setAvailable(true));
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D representation of the selected relationship",
    );
    renderer.domElement.setAttribute("role", "img");
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    scene.fog = new Fog(0x141c2c, 11, 22);
    const camera = new PerspectiveCamera(36, 1, 0.1, 30);
    const initialPosition = new Vector3(3.2, 3.1, 6.7);
    camera.position.copy(initialPosition);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 5;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 0.72, 0);

    const ambient = new AmbientLight("#c1d8ff", 1.7);
    const key = new DirectionalLight("#e3ecff", 2.5);
    key.position.set(1, 4, 3);
    scene.add(ambient, key);
    const grid = new GridHelper(18, 36, "#354969", "#28354d");
    grid.position.y = -0.18;
    scene.add(grid);

    const left = stack(scene, -1.5, "#5b94df");
    const right = stack(scene, 1.5, needsAttention ? accent : "#79c1fa");
    const directional = ["gate", "handoff"].includes(edge.kind);
    const beads = Array.from({ length: 5 }, (_, i) => {
      const dot = new Mesh(
        new SphereGeometry(i === 2 && needsAttention ? 0.1 : 0.043, 14, 9),
        new MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: needsAttention ? 0.43 : 0.7,
          roughness: 0.45,
        }),
      );
      scene.add(dot);
      return dot;
    });
    const state = {
      spacing: 45,
      reset() {
        camera.position.copy(initialPosition);
        controls.target.set(0, 0.72, 0);
        controls.update();
      },
    };
    sceneRef.current = state;
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = container;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let animation;
    const frame = (time) => {
      const distance = 0.16 + 0.009 * state.spacing;
      for (const layers of [left, right]) {
        layers.forEach((layer, i) => {
          layer.position.y = 0.03 + i * distance;
        });
      }
      beads.forEach((dot, i) => {
        const progress = directional && !reduced.matches ? (time * 0.00038 + i / 5) % 1 : i / 4;
        dot.position.set(
          -0.56 + progress * 1.12,
          0.03 + 3 * distance + Math.sin(progress * Math.PI) * 0.17,
          0,
        );
      });
      controls.update();
      renderer.render(scene, camera);
      animation = requestAnimationFrame(frame);
    };
    animation = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(update);
      cancelAnimationFrame(animation);
      observer.disconnect();
      controls.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (object.material) object.material.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, [edge.id, edge.kind, accent, needsAttention]);

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.spacing = spacing;
  }, [spacing, edge.id]);
  return (
    <section
      className={`space-card card ${large ? "space-large" : ""}`}
      aria-label="3D relationship preview"
    >
      <div className="space-heading">
        <span>
          <Box size={16} /> 3D relationship
        </span>
        <button
          className="icon-button"
          aria-label={large ? "Shrink 3D preview" : "Expand 3D preview"}
          aria-pressed={large}
          onClick={() => setLarge(!large)}
        >
          <Maximize size={15} />
        </button>
      </div>
      <div className="space-render" ref={host} data-webgl={available}>
        {!available && (
          <div className="fallback-stacks" aria-label="Static relationship preview">
            <i />
            <b>···</b>
            <i />
          </div>
        )}
        <div className="space-labels">
          <span>{edge.source}</span>
          <span>{edge.target}</span>
        </div>
      </div>
      <div className="space-controls">
        <label>
          Layer spacing{" "}
          <input
            type="range"
            aria-label="Layer spacing"
            value={spacing}
            onChange={(event) => setSpacing(Number(event.target.value))}
          />
        </label>
        <button
          className="icon-button"
          aria-label="Reset 3D view"
          onClick={() => {
            setSpacing(45);
            sceneRef.current?.reset();
          }}
        >
          <RotateCcw size={15} />
        </button>
      </div>
      <small>
        {available ? "Drag to rotate · Scroll to zoom" : "Static preview · WebGL unavailable"}
      </small>
    </section>
  );
}
