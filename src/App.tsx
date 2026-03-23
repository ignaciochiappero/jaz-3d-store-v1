import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import './App.css'

function App() {
  const mountRef = useRef<HTMLDivElement>(null)
  
  useEffect(() => {
    if (!mountRef.current) return
    
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xe0e0e0)
    scene.fog = new THREE.Fog(0xe0e0e0, 15, 45)
    
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000)
    
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    mountRef.current.appendChild(renderer.domElement)
    
    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 1))
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8)
    dirLight.position.set(5, 10, 5)
    dirLight.castShadow = true
    scene.add(dirLight)
    
    // Floor with texture
    const textureLoader = new THREE.TextureLoader()
    const floorTexture = textureLoader.load('/piso.jpg')
    floorTexture.wrapS = THREE.RepeatWrapping
    floorTexture.wrapT = THREE.RepeatWrapping
    floorTexture.repeat.set(5, 5) // Repeat 5x5 times
    
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshStandardMaterial({ 
        map: floorTexture,
        roughness: 0.8 
      })
    )
    floor.rotation.x = -Math.PI / 2
    floor.name = 'floor'
    scene.add(floor)
    
    scene.add(new THREE.GridHelper(20, 20, 0x888888, 0xaaaaaa))
    
    // Player
    const playerGroup = new THREE.Group()
    playerGroup.position.y = 0.5
    scene.add(playerGroup)
    
    // Click marker
    const clickMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xff6b6b, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    )
    clickMarker.rotation.x = -Math.PI / 2
    clickMarker.position.y = 0.02
    clickMarker.visible = false
    scene.add(clickMarker)
    
    // Animation state
    let mixer: THREE.AnimationMixer | null = null
    let actions: THREE.AnimationAction[] = []
    
    // Load cat
    const loader = new GLTFLoader()
    loader.load('/cat3D/source/cat_002.glb', (gltf) => {
      const cat = gltf.scene
      cat.scale.set(2.5, 2.5, 2.5)
      cat.visible = false
      
      cat.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true
        }
      })
      
      playerGroup.add(cat)
      
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cat)
        
        actions = gltf.animations.map((clip) => {
          const action = mixer!.clipAction(clip)
          action.setLoop(THREE.LoopRepeat, Infinity)
          action.play()
          return action
        })
        
        actions.forEach((action, i) => {
          action.weight = i === 0 ? 1 : 0
        })
      }
    })
    
    // Camera
    let yaw = Math.PI
    let pitch = 0
    const sensitivity = 0.003
    const speed = 6
    const boundary = 9
    
    let targetX: number | null = null
    let targetZ: number | null = null
    
    // Interaction state
    let dragging = false
    let dragStartX = 0
    let dragStartY = 0
    let clickStartX = 0
    let clickStartY = 0
    const tapThreshold = 10 // Higher for touch
    
    const handleStart = (x: number, y: number) => {
      dragging = true
      dragStartX = x
      dragStartY = y
      clickStartX = x
      clickStartY = y
    }
    
    const handleMove = (x: number, y: number) => {
      if (!dragging) return
      
      const dx = x - dragStartX
      const dy = y - dragStartY
      
      yaw += dx * sensitivity
      pitch += dy * sensitivity
      pitch = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, pitch))
      
      dragStartX = x
      dragStartY = y
    }
    
    const handleEnd = (x: number, y: number) => {
      if (!dragging) return
      
      const movedX = Math.abs(x - clickStartX)
      const movedY = Math.abs(y - clickStartY)
      
      // Check if it's a tap (not a drag)
      if (movedX < tapThreshold && movedY < tapThreshold) {
        const mouse = new THREE.Vector2(
          (x / window.innerWidth) * 2 - 1,
          -(y / window.innerHeight) * 2 + 1
        )
        
        const raycaster = new THREE.Raycaster()
        raycaster.setFromCamera(mouse, camera)
        
        const intersects = raycaster.intersectObjects(scene.children)
        
        for (const hit of intersects) {
          if (hit.object.name === 'floor') {
            targetX = Math.max(-boundary, Math.min(boundary, hit.point.x))
            targetZ = Math.max(-boundary, Math.min(boundary, hit.point.z))
            
            clickMarker.position.x = targetX
            clickMarker.position.z = targetZ
            clickMarker.visible = true
            break
          }
        }
      }
      
      dragging = false
    }
    
    // Mouse events
    renderer.domElement.addEventListener('mousedown', (e) => {
      handleStart(e.clientX, e.clientY)
    })
    
    window.addEventListener('mousemove', (e) => {
      handleMove(e.clientX, e.clientY)
    })
    
    window.addEventListener('mouseup', (e) => {
      handleEnd(e.clientX, e.clientY)
    })
    
    // Touch events
    renderer.domElement.addEventListener('touchstart', (e) => {
      e.preventDefault()
      if (e.touches.length === 1) {
        const touch = e.touches[0]
        handleStart(touch.clientX, touch.clientY)
      }
    }, { passive: false })
    
    window.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) {
        const touch = e.touches[0]
        handleMove(touch.clientX, touch.clientY)
      }
    })
    
    window.addEventListener('touchend', (e) => {
      if (e.changedTouches.length === 1) {
        const touch = e.changedTouches[0]
        handleEnd(touch.clientX, touch.clientY)
      }
    })
    
    // Initial camera
    camera.position.set(0, 2, 0)
    
    // Animation loop
    let lastTime = performance.now()
    let wasMoving = false
    
    const animate = () => {
      const now = performance.now()
      const delta = Math.min((now - lastTime) / 1000, 0.1)
      lastTime = now
      
      if (mixer) mixer.update(delta)
      
      let isMoving = false
      
      if (targetX !== null && targetZ !== null) {
        const dx = targetX - playerGroup.position.x
        const dz = targetZ - playerGroup.position.z
        const dist = Math.sqrt(dx * dx + dz * dz)
        
        if (dist > 0.1) {
          isMoving = true
          
          const s = speed * delta
          playerGroup.position.x += (dx / dist) * s
          playerGroup.position.z += (dz / dist) * s
          
          playerGroup.rotation.y = Math.atan2(dx, dz)
          yaw = Math.atan2(dx, dz)
        } else {
          targetX = null
          targetZ = null
          clickMarker.visible = false
        }
      }
      
      if (actions.length >= 2 && isMoving !== wasMoving) {
        wasMoving = isMoving
        actions[0].weight = isMoving ? 0 : 1
        actions[1].weight = isMoving ? 1 : 0
      }
      
      // Camera
      camera.position.set(playerGroup.position.x, playerGroup.position.y + 1.5, playerGroup.position.z)
      
      camera.lookAt(
        camera.position.x + Math.sin(yaw) * Math.cos(pitch),
        camera.position.y + Math.sin(pitch),
        camera.position.z + Math.cos(yaw) * Math.cos(pitch)
      )
      
      renderer.render(scene, camera)
      requestAnimationFrame(animate)
    }
    
    animate()
    
    // Resize handler
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
    }
    
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', () => {
      setTimeout(onResize, 100)
    })
    
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
      if (mixer) mixer.stopAllAction()
      mountRef.current?.removeChild(renderer.domElement)
      renderer.dispose()
    }
  }, [])
  
  return <div ref={mountRef} className="three-container" />
}

export default App