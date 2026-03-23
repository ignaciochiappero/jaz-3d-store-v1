import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import './App.css'

function App() {
  const mountRef = useRef<HTMLDivElement>(null)
  
  useEffect(() => {
    if (!mountRef.current) return
    
    // === SCENE ===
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
    const ambient = new THREE.AmbientLight(0xffffff, 1)
    scene.add(ambient)
    
    const directional = new THREE.DirectionalLight(0xffffff, 0.8)
    directional.position.set(5, 10, 5)
    directional.castShadow = true
    scene.add(directional)
    
    // Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshStandardMaterial({ color: 0xcccccc })
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)
    
    // Grid
    const grid = new THREE.GridHelper(20, 20, 0x888888, 0xaaaaaa)
    scene.add(grid)
    
    // === PLAYER ===
    let player: THREE.Object3D = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x4f46e5 })
    )
    player.position.y = 0.5
    player.castShadow = true
    scene.add(player)
    
    // === ANIMATION STATE ===
    let mixer: THREE.AnimationMixer | null = null
    let actions: THREE.AnimationAction[] = []
    
    // Load cat model
    const loader = new GLTFLoader()
    loader.load(
      '/cat3D/source/cat_002.glb',
      (gltf) => {
        scene.remove(player)
        player = gltf.scene
        player.scale.set(2.5, 2.5, 2.5)
        player.position.set(0, 0, 0)
        
        player.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true
          }
        })
        
        scene.add(player)
        console.log('Cat loaded!')
        
        // Setup animations
        if (gltf.animations && gltf.animations.length > 0) {
          console.log('Total animations:', gltf.animations.length)
          gltf.animations.forEach((clip, i) => {
            console.log(`Animation ${i}:`, clip.name, 'duration:', clip.duration.toFixed(2))
          })
          
          mixer = new THREE.AnimationMixer(player)
          
          // Play ALL animations
          actions = gltf.animations.map((clip) => {
            const action = mixer!.clipAction(clip)
            action.setLoop(THREE.LoopRepeat, Infinity)
            action.play()
            return action
          })
          
          // Set weights - first animation gets full weight, others get 0
          actions.forEach((action, i) => {
            action.weight = i === 0 ? 1 : 0
          })
          
          console.log('All animations playing, first one visible')
        } else {
          console.log('No animations found in model')
        }
      }
    )
    
    // === KEYBOARD STATE ===
    const keyState: { [key: string]: boolean } = {}
    
    window.addEventListener('keydown', (e) => {
      keyState[e.code] = true
    })
    
    window.addEventListener('keyup', (e) => {
      keyState[e.code] = false
    })
    
    // Camera
    let cameraAngle = Math.PI
    const cameraDistance = 6
    const cameraHeight = 3
    const moveSpeed = 6
    const boundary = 9
    
    let posX = 0
    let posZ = 0
    
    // Mouse rotation
    let isDragging = false
    let lastX = 0
    
    renderer.domElement.addEventListener('mousedown', (e) => {
      isDragging = true
      lastX = e.clientX
    })
    
    window.addEventListener('mouseup', () => isDragging = false)
    window.addEventListener('mousemove', (e) => {
      if (isDragging) {
        cameraAngle -= (e.clientX - lastX) * 0.005
        lastX = e.clientX
      }
    })
    
    // Initial camera
    const camPos = new THREE.Vector3(0, cameraHeight, cameraDistance)
    camera.position.copy(camPos)
    camera.lookAt(0, 0.5, 0)
    
    // Animation
    let lastTime = performance.now()
    let wasMoving = false
    
    const animate = () => {
      const now = performance.now()
      const delta = Math.min((now - lastTime) / 1000, 0.1)
      lastTime = now
      
      // Update animation mixer
      if (mixer) {
        mixer.update(delta)
      }
      
      // Movement
      let dx = 0
      let dz = 0
      
      if (keyState['KeyW'] || keyState['ArrowUp']) dz -= 1
      if (keyState['KeyS'] || keyState['ArrowDown']) dz += 1
      if (keyState['KeyA'] || keyState['ArrowLeft']) dx -= 1
      if (keyState['KeyD'] || keyState['ArrowRight']) dx += 1
      
      const isMoving = dx !== 0 || dz !== 0
      
      // Switch animation when movement state changes
      if (actions.length >= 2 && isMoving !== wasMoving) {
        wasMoving = isMoving
        
        if (isMoving) {
          // Switch to second animation (usually the walk)
          actions[0].weight = 0
          actions[1].weight = 1
          console.log('Play: walk animation')
        } else {
          // Switch to first animation (usually idle)
          actions[0].weight = 1
          actions[1].weight = 0
          console.log('Play: idle animation')
        }
      }
      
      // Apply camera rotation
      if (isMoving) {
        const sin = Math.sin(cameraAngle)
        const cos = Math.cos(cameraAngle)
        
        const newDx = dx * cos - dz * sin
        const newDz = dx * sin + dz * cos
        
        dx = newDx
        dz = newDz
        
        const len = Math.sqrt(dx * dx + dz * dz)
        dx /= len
        dz /= len
        
        const speed = moveSpeed * delta
        posX += dx * speed
        posZ += dz * speed
        
        posX = Math.max(-boundary, Math.min(boundary, posX))
        posZ = Math.max(-boundary, Math.min(boundary, posZ))
        
        player.position.x = posX
        player.position.z = posZ
        player.rotation.y = Math.atan2(dx, dz)
      }
      
      // Camera follow
      const targetX = player.position.x + Math.sin(cameraAngle) * cameraDistance
      const targetZ = player.position.z + Math.cos(cameraAngle) * cameraDistance
      const targetY = player.position.y + cameraHeight
      
      camPos.x += (targetX - camPos.x) * 0.08
      camPos.y += (targetY - camPos.y) * 0.08
      camPos.z += (targetZ - camPos.z) * 0.08
      
      camera.position.copy(camPos)
      camera.lookAt(player.position.x, player.position.y + 0.3, player.position.z)
      
      renderer.render(scene, camera)
      requestAnimationFrame(animate)
    }
    
    animate()
    
    // Resize
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('resize', handleResize)
    
    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize)
      if (mixer) mixer.stopAllAction()
      mountRef.current?.removeChild(renderer.domElement)
      renderer.dispose()
    }
  }, [])
  
  return <div ref={mountRef} className="three-container" />
}

export default App
