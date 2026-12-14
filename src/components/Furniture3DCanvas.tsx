import { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getSpeciesById, type TreeSpecies, type TreeSpeciesId } from '../shared/catalog.ts';
import {
  getCameraPreset,
  type CameraPresetId,
  type Furniture3DKind,
} from '../shared/studio3d.ts';
import {
  applyExplodeFactor,
  buildFurnitureModel,
  createStudioMaterialPalette,
  disposeFurnitureGroup,
  disposeMaterialPalette,
  type StudioMaterialPalette,
} from '../three/furnitureModels.ts';
import {
  createContactShadowTexture,
  createWoodTextureSet,
  type WoodTextureSet,
} from '../three/woodTextures.ts';

export interface Furniture3DCanvasHandle {
  setScrollPose: (explodeFactor: number, turntableYaw: number, elevationOffset: number) => void;
}

interface Furniture3DCanvasProps {
  kind: Furniture3DKind;
  speciesId: TreeSpeciesId;
  species?: TreeSpecies;
  explodeFactor?: number;
  cameraPreset?: CameraPresetId;
  autoRotate?: boolean;
  stageTheme?: 'obsidian' | 'sand' | 'ivory';
  paused?: boolean;
  ariaLabel?: string;
  className?: string;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return true;
  }
}

export const Furniture3DCanvas = memo(
  forwardRef<Furniture3DCanvasHandle, Furniture3DCanvasProps>(function Furniture3DCanvas(
    {
      kind,
      speciesId,
      species,
      explodeFactor = 0,
      cameraPreset = 'three-quarter',
      autoRotate = false,
      stageTheme = 'ivory',
      paused = false,
      ariaLabel = 'Interactive 3D solid-timber furniture studio',
      className = '',
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const resolvedSpecies = species ?? getSpeciesById(speciesId);

    const engineRef = useRef<{
      setKind: (nextKind: Furniture3DKind) => void;
      setSpecies: (nextSpecies: TreeSpecies) => void;
      setExplode: (nextExplode: number) => void;
      setScrollPose: (nextExplode: number, nextYaw: number, nextElevation: number) => void;
      setCameraPreset: (nextPreset: CameraPresetId) => void;
      setAutoRotate: (enabled: boolean) => void;
      setPaused: (isPaused: boolean) => void;
      setTheme: (theme: 'obsidian' | 'sand' | 'ivory') => void;
    } | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        setScrollPose: (nextExplode, nextYaw, nextElevation) => {
          engineRef.current?.setScrollPose(nextExplode, nextYaw, nextElevation);
        },
      }),
      []
    );

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          alpha: true,
          powerPreference: 'default',
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const width = Math.max(container.clientWidth, 300);
      const height = Math.max(container.clientHeight, 220);

      // Cap pixelRatio at 1.5 to keep retina & laptop frame rates silky smooth
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = false;

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.touchAction = 'none';
      canvas.setAttribute('aria-label', ariaLabel);
      container.appendChild(canvas);

      const scene = new THREE.Scene();
      let pmremGenerator: THREE.PMREMGenerator | null = null;
      let envRT: THREE.WebGLRenderTarget | null = null;

      const initialPreset = getCameraPreset(cameraPreset);
      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
      camera.position.set(...initialPreset.position);

      const controls = new OrbitControls(camera, canvas);
      controls.target.set(...initialPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.09;
      controls.enablePan = false;
      controls.minDistance = 1.35;
      controls.maxDistance = 5.4;
      controls.minPolarAngle = 0.15;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.autoRotate = !isSoftwareGl && autoRotate && !paused;
      controls.autoRotateSpeed = 0.65;
      controls.update();

      // 3-point sculptural lighting (zero shadowMap pass; radial contact shadow used below)
      const hemiLight = new THREE.HemisphereLight(0xfaf3e8, 0x2a241f, 0.85);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.75);
      keyLight.position.set(3.2, 4.8, 3.0);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xe69f70, 0.95);
      rimLight.position.set(-3.4, 2.4, -2.8);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xdbe4ef, 0.55);
      fillLight.position.set(-2.6, 1.5, 2.8);
      scene.add(fillLight);

      // Architectural studio turntable plinth & contact shadow
      const plinthGroup = new THREE.Group();
      const plinthGeo = new THREE.CylinderGeometry(1.38, 1.44, 0.036, 36);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: stageTheme === 'obsidian' ? 0x241714 : 0xe4d9c6,
        roughness: 0.72,
        metalness: 0.1,
      });
      const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
      plinthMesh.position.y = -0.02;
      plinthGroup.add(plinthMesh);

      const outerRingGeo = new THREE.RingGeometry(1.36, 1.38, 48);
      outerRingGeo.rotateX(-Math.PI / 2);
      const outerRingMat = new THREE.MeshBasicMaterial({
        color: 0x4f2117,
        transparent: true,
        opacity: 0.65,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.position.y = -0.001;
      plinthGroup.add(outerRing);

      const innerRingGeo = new THREE.RingGeometry(0.92, 0.93, 48);
      innerRingGeo.rotateX(-Math.PI / 2);
      const innerRingMat = new THREE.MeshBasicMaterial({
        color: stageTheme === 'obsidian' ? 0xf7f3ea : 0x241714,
        transparent: true,
        opacity: 0.16,
      });
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.position.y = -0.001;
      plinthGroup.add(innerRing);

      // Subtle architectural cardinal ticks on the turntable so scroll rotation reads cleanly
      const tickGeo = new THREE.BoxGeometry(0.015, 0.004, 0.075);
      const tickMat = new THREE.MeshBasicMaterial({
        color: 0x8f5e51,
        transparent: true,
        opacity: 0.78,
      });
      const turntableMarkerGroup = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const tick = new THREE.Mesh(tickGeo, tickMat);
        tick.position.set(Math.sin(angle) * 1.29, 0.0, Math.cos(angle) * 1.29);
        tick.rotation.y = angle;
        turntableMarkerGroup.add(tick);
      }
      plinthGroup.add(turntableMarkerGroup);

      const contactTex = createContactShadowTexture();
      const contactGeo = new THREE.PlaneGeometry(2.15, 2.15);
      contactGeo.rotateX(-Math.PI / 2);
      const contactMat = new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      });
      const contactPlane = new THREE.Mesh(contactGeo, contactMat);
      contactPlane.position.y = 0.001;
      plinthGroup.add(contactPlane);
      scene.add(plinthGroup);

      // Dedicated turntable pivot so scrollytelling rotates the piece without fighting OrbitControls
      const turntableGroup = new THREE.Group();
      scene.add(turntableGroup);

      // Palette & cached procedural wood textures
      const palette: StudioMaterialPalette = createStudioMaterialPalette();
      const textureCache = new Map<string, WoodTextureSet>();
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const applySpeciesMaterial = (sp: TreeSpecies) => {
        const cacheKey = `${sp.id}:${sp.toneHex}:${sp.grainHex}`;
        let texSet = textureCache.get(cacheKey);
        if (!texSet) {
          texSet = createWoodTextureSet(sp, maxAniso);
          textureCache.set(cacheKey, texSet);
        }
        palette.wood.map = texSet.map;
        palette.wood.color.set(0xffffff);
        palette.wood.roughness = sp.id === 'kamagong' || sp.hardnessLbf >= 2400 ? 0.36 : 0.44;
        palette.wood.needsUpdate = true;

        palette.woodAccent.map = texSet.map;
        palette.woodAccent.color.set(0xded5c8);
        palette.woodAccent.roughness = 0.5;
        palette.woodAccent.needsUpdate = true;
      };

      let currentFurniture: THREE.Group = buildFurnitureModel(kind, palette);
      turntableGroup.add(currentFurniture);
      applySpeciesMaterial(resolvedSpecies);

      // Animation / Render state (zero GC in loop)
      let disposed = false;
      let rafId = 0;
      let renderScheduled = false;
      let currentExplode = explodeFactor ?? 0;
      let targetExplode = explodeFactor ?? 0;
      let currentYaw = 0;
      let targetYaw = 0;
      let currentElevation = 0;
      let targetElevation = 0;
      let isAutoRotating = !isSoftwareGl && autoRotate;
      let isPaused = paused;
      let isVisible = true;
      let isTabVisible = typeof document === 'undefined' ? true : !document.hidden;
      let cameraTransitioning = false;
      let dampingFramesLeft = 0;
      const desiredCamPos = new THREE.Vector3(...initialPreset.position);
      const desiredTarget = new THREE.Vector3(...initialPreset.target);
      let lastTime = performance.now();

      applyExplodeFactor(currentFurniture, currentExplode);

      const glCtx = isSoftwareGl ? renderer.getContext() : null;
      const afterDraw = () => {
        if (!glCtx || !('fenceSync' in glCtx)) return;
        const sync = (glCtx as WebGL2RenderingContext).fenceSync(
          (glCtx as WebGL2RenderingContext).SYNC_GPU_COMMANDS_COMPLETE,
          0
        );
        if (!sync) return;
        const wgl2 = glCtx as WebGL2RenderingContext;
        wgl2.flush();
        const poll = () => {
          if (disposed) {
            wgl2.deleteSync(sync);
            return;
          }
          const status = wgl2.clientWaitSync(sync, 0, 0);
          if (status === wgl2.TIMEOUT_EXPIRED) {
            setTimeout(poll, 16);
          } else {
            wgl2.deleteSync(sync);
          }
        };
        setTimeout(poll, 0);
      };

      const canRender = () => !disposed && !isPaused && isVisible && isTabVisible;

      const needsContinuousLoop = () => {
        if (!canRender()) return false;
        if (Math.abs(currentExplode - targetExplode) > 0.002) return true;
        if (Math.abs(currentYaw - targetYaw) > 0.002) return true;
        if (Math.abs(currentElevation - targetElevation) > 0.001) return true;
        if (cameraTransitioning) return true;
        if (dampingFramesLeft > 0) return true;
        if (isAutoRotating) return true;
        return false;
      };

      const tick = (now: number) => {
        rafId = 0;
        renderScheduled = false;
        if (!canRender()) return;

        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        if (Math.abs(currentExplode - targetExplode) > 0.001) {
          currentExplode = isSoftwareGl
            ? targetExplode
            : THREE.MathUtils.damp(currentExplode, targetExplode, 14, dt);
          if (Math.abs(currentExplode - targetExplode) <= 0.001) {
            currentExplode = targetExplode;
          }
          applyExplodeFactor(currentFurniture, currentExplode);
        }

        if (Math.abs(currentYaw - targetYaw) > 0.001) {
          currentYaw = isSoftwareGl
            ? targetYaw
            : THREE.MathUtils.damp(currentYaw, targetYaw, 12, dt);
          if (Math.abs(currentYaw - targetYaw) <= 0.001) {
            currentYaw = targetYaw;
          }
          turntableGroup.rotation.y = currentYaw;
          turntableMarkerGroup.rotation.y = currentYaw;
        }

        if (Math.abs(currentElevation - targetElevation) > 0.0005) {
          currentElevation = isSoftwareGl
            ? targetElevation
            : THREE.MathUtils.damp(currentElevation, targetElevation, 12, dt);
          if (Math.abs(currentElevation - targetElevation) <= 0.0005) {
            currentElevation = targetElevation;
          }
          turntableGroup.position.y = currentElevation;
        }

        if (cameraTransitioning) {
          if (isSoftwareGl) {
            camera.position.copy(desiredCamPos);
            controls.target.copy(desiredTarget);
            cameraTransitioning = false;
          } else {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 10, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 10, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 10, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 10, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 10, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 10, dt);
            if (
              camera.position.distanceTo(desiredCamPos) < 0.014 &&
              controls.target.distanceTo(desiredTarget) < 0.014
            ) {
              camera.position.copy(desiredCamPos);
              controls.target.copy(desiredTarget);
              cameraTransitioning = false;
            }
          }
        }

        if (dampingFramesLeft > 0) {
          dampingFramesLeft -= 1;
        }

        controls.autoRotate = isAutoRotating && !cameraTransitioning;
        controls.update();
        renderer.render(scene, camera);
        afterDraw();

        if (needsContinuousLoop()) {
          renderScheduled = true;
          rafId = requestAnimationFrame(tick);
        }
      };

      const requestRender = () => {
        if (!canRender() || renderScheduled) return;
        renderScheduled = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      };

      const handleControlStart = () => {
        cameraTransitioning = false;
        dampingFramesLeft = isSoftwareGl ? 0 : 28;
        requestRender();
      };
      const handleControlEnd = () => {
        dampingFramesLeft = isSoftwareGl ? 0 : 28;
        requestRender();
      };
      const handleControlChange = () => {
        requestRender();
      };
      controls.addEventListener('start', handleControlStart);
      controls.addEventListener('end', handleControlEnd);
      controls.addEventListener('change', handleControlChange);

      // Pause rendering completely when scrolled offscreen
      const intersectionObserver = new IntersectionObserver(
        (entries) => {
          if (disposed || entries.length === 0) return;
          isVisible = entries[0].isIntersecting;
          if (isVisible) {
            requestRender();
          } else if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
            renderScheduled = false;
          }
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(container);

      // Pause rendering when browser tab is hidden
      const handleVisibilityChange = () => {
        isTabVisible = !document.hidden;
        if (isTabVisible) {
          requestRender();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
          renderScheduled = false;
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      // ResizeObserver for crisp responsive viewport
      const resizeObserver = new ResizeObserver((entries) => {
        if (disposed || entries.length === 0) return;
        const rect = entries[0].contentRect;
        const w = Math.max(Math.round(rect.width), 240);
        const h = Math.max(Math.round(rect.height), 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      });
      resizeObserver.observe(container);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
          renderScheduled = false;
        }
      };
      const handleContextRestored = () => {
        requestRender();
      };
      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      engineRef.current = {
        setKind: (nextKind) => {
          turntableGroup.remove(currentFurniture);
          disposeFurnitureGroup(currentFurniture);
          currentFurniture = buildFurnitureModel(nextKind, palette);
          applyExplodeFactor(currentFurniture, currentExplode);
          turntableGroup.add(currentFurniture);
          requestRender();
        },
        setSpecies: (nextSpecies: TreeSpecies) => {
          applySpeciesMaterial(nextSpecies);
          requestRender();
        },
        setExplode: (nextExplode) => {
          targetExplode = Math.max(0, Math.min(1, nextExplode));
          requestRender();
        },
        setScrollPose: (nextExplode, nextYaw, nextElevation) => {
          targetExplode = Math.max(0, Math.min(1, nextExplode));
          targetYaw = nextYaw;
          targetElevation = nextElevation;
          requestRender();
        },
        setCameraPreset: (nextPreset) => {
          const cfg = getCameraPreset(nextPreset);
          desiredCamPos.set(...cfg.position);
          desiredTarget.set(...cfg.target);
          cameraTransitioning = true;
          requestRender();
        },
        setAutoRotate: (enabled) => {
          isAutoRotating = !isSoftwareGl && enabled;
          controls.autoRotate = isAutoRotating && !isPaused;
          if (isAutoRotating) {
            requestRender();
          }
        },
        setPaused: (nextPaused) => {
          isPaused = nextPaused;
          if (!isPaused) {
            requestRender();
          } else if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
            renderScheduled = false;
          }
        },
        setTheme: (nextTheme) => {
          plinthMat.color.set(nextTheme === 'obsidian' ? 0x241714 : 0xe4d9c6);
          innerRingMat.color.set(nextTheme === 'obsidian' ? 0xf7f3ea : 0x241714);
          requestRender();
        },
      };

      // Initial synchronous draw so first frame is immediately ready
      renderer.render(scene, camera);
      afterDraw();
      if (needsContinuousLoop()) {
        requestRender();
      }

      // Lazy-load heavy RoomEnvironment PBR reflections after first paint
      const envRafId = requestAnimationFrame(() => {
        if (disposed) return;
        void import('three/examples/jsm/environments/RoomEnvironment.js')
          .then(({ RoomEnvironment }) => {
            if (disposed) return;
            pmremGenerator = new THREE.PMREMGenerator(renderer);
            const envScene = new RoomEnvironment();
            envRT = pmremGenerator.fromScene(envScene, 0.04);
            scene.environment = envRT.texture;
            envScene.dispose();
            requestRender();
          })
          .catch(() => {
            // 3-point sculptural lights already illuminate the furniture cleanly
          });
      });

      return () => {
        disposed = true;
        engineRef.current = null;
        cancelAnimationFrame(envRafId);
        if (rafId) cancelAnimationFrame(rafId);
        intersectionObserver.disconnect();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        resizeObserver.disconnect();
        controls.removeEventListener('start', handleControlStart);
        controls.removeEventListener('end', handleControlEnd);
        controls.removeEventListener('change', handleControlChange);
        controls.dispose();
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);

        turntableGroup.remove(currentFurniture);
        disposeFurnitureGroup(currentFurniture);
        plinthGeo.dispose();
        plinthMat.dispose();
        outerRingGeo.dispose();
        outerRingMat.dispose();
        innerRingGeo.dispose();
        innerRingMat.dispose();
        tickGeo.dispose();
        tickMat.dispose();
        contactGeo.dispose();
        contactMat.dispose();
        contactTex.dispose();

        textureCache.forEach((set) => {
          set.map.dispose();
        });
        textureCache.clear();
        disposeMaterialPalette(palette);

        envRT?.dispose();
        pmremGenerator?.dispose();
        renderer.dispose();
        if (canvas.parentElement === container) {
          container.removeChild(canvas);
        }
      };
      // Intentionally mounted once; incremental state updates flow through engineRef
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      engineRef.current?.setKind(kind);
    }, [kind]);

    useEffect(() => {
      engineRef.current?.setSpecies(resolvedSpecies);
    }, [resolvedSpecies.id, resolvedSpecies.toneHex, resolvedSpecies.grainHex, resolvedSpecies.hardnessLbf]);

    useEffect(() => {
      if (typeof explodeFactor === 'number') {
        engineRef.current?.setExplode(explodeFactor);
      }
    }, [explodeFactor]);

    useEffect(() => {
      engineRef.current?.setCameraPreset(cameraPreset);
    }, [cameraPreset]);

    useEffect(() => {
      engineRef.current?.setAutoRotate(autoRotate);
    }, [autoRotate]);

    useEffect(() => {
      engineRef.current?.setPaused(paused);
    }, [paused]);

    useEffect(() => {
      engineRef.current?.setTheme(stageTheme);
    }, [stageTheme]);

    useEffect(() => {
      const canvasEl = mountRef.current?.querySelector('canvas');
      if (canvasEl && ariaLabel) {
        canvasEl.setAttribute('aria-label', ariaLabel);
      }
    }, [ariaLabel]);

    if (webglUnavailable) {
      return (
        <div
          className={`flex h-full w-full flex-col items-center justify-center rounded-2xl border border-[#241714]/14 bg-[#EFE7D8] px-6 text-center text-[#241714] ${className}`}
        >
          <p className="font-display text-lg font-semibold">3D Studio Preview Unavailable</p>
          <p className="mt-1.5 max-w-xs text-xs text-[#241714]/70">
            Enable WebGL in your browser to orbit furniture geometry and inspect native Philippine wood
            layers.
          </p>
        </div>
      );
    }

    return <div ref={mountRef} className={`h-full w-full select-none ${className}`} />;
  })
);
