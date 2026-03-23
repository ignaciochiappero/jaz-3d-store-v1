import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Octree } from "three/addons/math/Octree.js";
import { OctreeHelper } from "three/addons/helpers/OctreeHelper.js";
import "./App.css";

function App() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe0e0e0);
    scene.fog = new THREE.Fog(0xe0e0e0, 15, 45);

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    mountRef.current.appendChild(renderer.domElement);

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 1));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 5);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Floor texture
    const textureLoader = new THREE.TextureLoader();
    const floorTexture = textureLoader.load("/piso.jpg");
    floorTexture.wrapS = THREE.RepeatWrapping;
    floorTexture.wrapT = THREE.RepeatWrapping;
    floorTexture.repeat.set(5, 5);

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTexture.clone(),
      roughness: 0.8,
    });
    floorMat.map!.wrapS = THREE.RepeatWrapping;
    floorMat.map!.wrapT = THREE.RepeatWrapping;
    floorMat.map!.repeat.set(5, 5);

    // Collidable objects
    const collidables = new THREE.Group();
    scene.add(collidables);

    // First floor
    const firstFloor = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.1, 20),
      floorMat,
    );
    firstFloor.position.y = -0.05;
    collidables.add(firstFloor);

    scene.add(new THREE.GridHelper(20, 20, 0x888888, 0xaaaaaa));

    // Second floor
    const secondFloorMat = new THREE.MeshStandardMaterial({
      map: floorTexture.clone(),
      roughness: 0.8,
    });
    secondFloorMat.map!.wrapS = THREE.RepeatWrapping;
    secondFloorMat.map!.wrapT = THREE.RepeatWrapping;
    secondFloorMat.map!.repeat.set(5, 5);

    const secondFloor = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.1, 10),
      secondFloorMat,
    );
    secondFloor.position.set(0, 3, -5);
    collidables.add(secondFloor);

    // Walls
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });

    const walls = [
      { w: 20, h: 6, x: 0, y: 3, z: -10, ry: 0 },
      { w: 20, h: 6, x: -10, y: 3, z: 0, ry: Math.PI / 2 },
      { w: 20, h: 6, x: 10, y: 3, z: 0, ry: Math.PI / 2 },
      { w: 20, h: 3, x: 0, y: 1.5, z: 10, ry: Math.PI },
    ];

    walls.forEach((w) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(w.w, w.h, 0.2),
        wallMat,
      );
      wall.position.set(w.x, w.y, w.z);
      wall.rotation.y = w.ry;
      collidables.add(wall);
    });

    // STAIRS - Al costado derecho, al borde del segundo piso
    const stairWidth = 3;
    const stairHeight = 3;
    const numSteps = 12;
    const stepH = stairHeight / numSteps;
    const stepD = 5 / numSteps;
    const stepMat = new THREE.MeshStandardMaterial({ color: 0xbbbbbb });

    const stairX = 8.5; // Posición en X (izquierda/derecha)
    const stairZ = 5; // Posición en Z (adelante/atrás) - Cambiá este valor!
    const stairs: THREE.Object3D[] = [];

    for (let i = 0; i < numSteps; i++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(stairWidth, stepH, stepD),
        stepMat,
      );
      step.position.set(
        stairX,
        stepH * i + stepH / 2,
        stairZ - stepD * i - stepD / 2,
      );
      step.castShadow = true;
      collidables.add(step);
      stairs.push(step);
    }

    // Railing al borde del segundo piso
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      transparent: true,
      opacity: 0.4,
    });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(20, 0.8, 0.15), railMat);
    rail.position.set(0, 3.4, 0);
    scene.add(rail);

    // Railing en la apertura de las escaleras
    const railSide1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.8, 5),
      railMat,
    );
    railSide1.position.set(stairX - stairWidth / 2 - 0.1, 3.4, -2.5);
    scene.add(railSide1);

    const railSide2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.8, 5),
      railMat,
    );
    railSide2.position.set(stairX + stairWidth / 2 + 0.1, 3.4, -2.5);
    scene.add(railSide2);

    // BUILD OCTREE
    const worldOctree = new Octree();
    worldOctree.fromGraphNode(collidables);

    const octreeHelper = new OctreeHelper(worldOctree, 0xff0000);
    octreeHelper.visible = false;
    scene.add(octreeHelper);

    // Player
    const playerGroup = new THREE.Group();
    playerGroup.position.set(0, 0.5, 5);
    scene.add(playerGroup);

    // Click marker
    const clickMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.5, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff6b6b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      }),
    );
    clickMarker.rotation.x = -Math.PI / 2;
    clickMarker.visible = false;
    scene.add(clickMarker);

    // Debug markers
    const wpMarkers: THREE.Mesh[] = [];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.1),
        new THREE.MeshBasicMaterial({ color: 0x00ff00 }),
      );
      m.visible = false;
      scene.add(m);
      wpMarkers.push(m);
    }

    // Animation
    let mixer: THREE.AnimationMixer | null = null;
    let actions: THREE.AnimationAction[] = [];

    const loader = new GLTFLoader();
    loader.load("/cat3D/source/cat_002.glb", (gltf) => {
      const cat = gltf.scene;
      cat.scale.set(2.5, 2.5, 2.5);
      cat.visible = false;
      cat.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) child.castShadow = true;
      });
      playerGroup.add(cat);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cat);
        actions = gltf.animations.map((clip) => {
          const action = mixer!.clipAction(clip);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.play();
          return action;
        });
        actions.forEach((action, i) => (action.weight = i === 0 ? 1 : 0));
      }
    });

    // Camera
    let yaw = Math.PI;
    let pitch = 0;
    const sensitivity = 0.003;
    const moveSpeed = 4;

    // Raycaster for floor detection
    const downRaycaster = new THREE.Raycaster();

    // Path
    interface Waypoint {
      x: number;
      y: number;
      z: number;
    }
    let waypoints: Waypoint[] = [];
    let currentWaypoint: Waypoint | null = null;

    const goTo = (tx: number, tz: number, ty: number) => {
      waypoints = [];

      const py = playerGroup.position.y;
      const needsStairs = Math.abs(ty - py) > 1;

      if (needsStairs && ty > py) {
        // SUBIR: Ir a la escalera, subir, luego al destino
        waypoints.push({ x: stairX, z: stairZ, y: 0.5 }); // Frente de la escalera

        for (let i = 0; i < numSteps; i++) {
          waypoints.push({
            x: stairX,
            z: stairZ - stepD * i - stepD / 2,
            y: stepH * (i + 1),
          });
        }

        waypoints.push({ x: stairX, z: stairZ - 5, y: 3 }); // Arriba de la escalera
        waypoints.push({ x: tx, z: tz, y: ty }); // Destino final
      } else if (needsStairs && ty < py) {
        // BAJAR: Ir a la escalera, bajar, luego al destino
        waypoints.push({ x: stairX, z: stairZ - 5, y: 3 }); // Arriba de la escalera

        for (let i = numSteps - 1; i >= 0; i--) {
          waypoints.push({
            x: stairX,
            z: stairZ - stepD * i - stepD / 2,
            y: stepH * i,
          });
        }

        waypoints.push({ x: stairX, z: stairZ, y: 0.5 }); // Abajo de la escalera
        waypoints.push({ x: tx, z: tz, y: ty }); // Destino final
      } else {
        waypoints.push({ x: tx, z: tz, y: ty });
      }

      wpMarkers.forEach((m, i) => {
        if (i < waypoints.length) {
          m.position.set(waypoints[i].x, waypoints[i].y + 0.3, waypoints[i].z);
          m.visible = true;
        } else {
          m.visible = false;
        }
      });

      clickMarker.position.set(tx, ty + 0.02, tz);
      clickMarker.visible = true;

      if (waypoints.length > 0) {
        currentWaypoint = waypoints.shift()!;
      }

      console.log("Path:", waypoints.length + 1, "waypoints");
    };

    // Mouse/touch
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let clickStartX = 0;
    let clickStartY = 0;

    const onStart = (x: number, y: number) => {
      dragging = true;
      dragStartX = x;
      dragStartY = y;
      clickStartX = x;
      clickStartY = y;
    };

    const onMove = (x: number, y: number) => {
      if (!dragging) return;
      const dx = x - dragStartX;
      const dy = y - dragStartY;
      yaw += dx * sensitivity;
      pitch += dy * sensitivity;
      pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, pitch));
      dragStartX = x;
      dragStartY = y;
    };

    const onEnd = (x: number, y: number) => {
      if (!dragging) return;

      const movedX = Math.abs(x - clickStartX);
      const movedY = Math.abs(y - clickStartY);

      if (movedX < 10 && movedY < 10) {
        const mouse = new THREE.Vector2(
          (x / window.innerWidth) * 2 - 1,
          -(y / window.innerHeight) * 2 + 1,
        );

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, camera);

        // Hit test con los pisos reales
        const hits = raycaster.intersectObjects(collidables.children);
        
        for (const hit of hits) {
          // Determinar qué piso es basado en la posición Y
          const hitY = hit.point.y;
          
          if (hitY > 1.5) {
            // Piso superior (y ≈ 3)
            goTo(hit.point.x, hit.point.z, 3);
            break;
          } else if (hitY < 0.5) {
            // Piso inferior (y ≈ 0)
            goTo(hit.point.x, hit.point.z, 0);
            break;
          }
        }
      }

      dragging = false;
    };

    renderer.domElement.addEventListener("mousedown", (e) =>
      onStart(e.clientX, e.clientY),
    );
    window.addEventListener("mousemove", (e) => onMove(e.clientX, e.clientY));
    window.addEventListener("mouseup", (e) => onEnd(e.clientX, e.clientY));

    renderer.domElement.addEventListener(
      "touchstart",
      (e) => {
        e.preventDefault();
        if (e.touches.length === 1)
          onStart(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: false },
    );

    window.addEventListener("touchmove", (e) => {
      if (e.touches.length === 1)
        onMove(e.touches[0].clientX, e.touches[0].clientY);
    });

    window.addEventListener("touchend", (e) => {
      if (e.changedTouches.length === 1)
        onEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    });

    // Initial camera
    camera.position.set(0, 2, 8);

    // Animation loop
    let lastTime = performance.now();
    let wasMoving = false;

    const animate = () => {
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (mixer) mixer.update(delta);

      let isMoving = false;

      if (currentWaypoint) {
        const dx = currentWaypoint.x - playerGroup.position.x;
        const dz = currentWaypoint.z - playerGroup.position.z;
        const distXZ = Math.sqrt(dx * dx + dz * dz);

        if (distXZ > 0.2) {
          isMoving = true;

          const speed = moveSpeed * delta;
          playerGroup.position.x += (dx / distXZ) * speed;
          playerGroup.position.z += (dz / distXZ) * speed;

          // Raycast down to find floor
          downRaycaster.set(
            new THREE.Vector3(
              playerGroup.position.x,
              playerGroup.position.y + 2,
              playerGroup.position.z,
            ),
            new THREE.Vector3(0, -1, 0),
          );

          const hits = downRaycaster.intersectObjects(collidables.children);
          if (hits.length > 0) {
            const surfaceY = hits[0].point.y;
            playerGroup.position.y = surfaceY + 0.5;
          }

          playerGroup.rotation.y = Math.atan2(dx, dz);
          yaw = Math.atan2(dx, dz);
        } else {
          playerGroup.position.x = currentWaypoint.x;
          playerGroup.position.z = currentWaypoint.z;

          if (waypoints.length > 0) {
            currentWaypoint = waypoints.shift()!;
          } else {
            currentWaypoint = null;
            clickMarker.visible = false;
            wpMarkers.forEach((m) => (m.visible = false));
          }
        }
      }

      // Animation
      if (actions.length >= 2 && isMoving !== wasMoving) {
        wasMoving = isMoving;
        actions[0].weight = isMoving ? 0 : 1;
        actions[1].weight = isMoving ? 1 : 0;
      }

      // Camera
      camera.position.set(
        playerGroup.position.x,
        playerGroup.position.y + 1.5,
        playerGroup.position.z,
      );
      camera.lookAt(
        camera.position.x + Math.sin(yaw) * Math.cos(pitch),
        camera.position.y + Math.sin(pitch),
        camera.position.z + Math.cos(yaw) * Math.cos(pitch),
      );

      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };

    animate();

    // Resize
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", () =>
      setTimeout(onResize, 100),
    );

    return () => {
      window.removeEventListener("resize", onResize);
      if (mixer) mixer.stopAllAction();
      mountRef.current?.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="three-container" />;
}

export default App;
