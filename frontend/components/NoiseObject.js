import { useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshDistortMaterial, Sphere } from '@react-three/drei'
import { RigidBody } from '@react-three/rapier'
import * as THREE from 'three'

export default function NoiseObject({ score, position, isFleeing, shakeIntensity }) {
  const rigidBody = useRef()
  
  // 振り（Shake）を検知した時に衝撃を与える
  useEffect(() => {
    if (rigidBody.current && shakeIntensity > 15) {
      // 衝撃をランダムな方向に与えて、中のものをぐちゃぐちゃにする
      rigidBody.current.applyImpulse({ 
        x: (Math.random() - 0.5) * shakeIntensity * 0.5, 
        y: (Math.random() - 0.5) * shakeIntensity * 0.5, 
        z: (Math.random() - 0.5) * shakeIntensity * 0.5 
      }, true)
    }
  }, [shakeIntensity])

  // 浄化（Fleeing）時は上に向かってぶっ飛んでいく
  useEffect(() => {
    if (isFleeing && rigidBody.current) {
      // 強烈な上方向（または外側）への衝撃
      rigidBody.current.applyImpulse({ 
        x: (Math.random() - 0.5) * 50, 
        y: 80 + Math.random() * 50, 
        z: (Math.random() - 0.5) * 50 
      }, true)
      // 回転も加える
      rigidBody.current.applyTorqueImpulse({
        x: Math.random() * 10,
        y: Math.random() * 10,
        z: Math.random() * 10
      }, true)
    }
  }, [isFleeing])

  const color = new THREE.Color(`rgb(${Math.floor(score * 155 + 100)}, 20, 30)`)
  
  return (
    <RigidBody 
      ref={rigidBody} 
      position={position} 
      colliders="ball" 
      restitution={0.8} // よく跳ねる
      friction={0.1}
    >
      <Sphere args={[0.5, 32, 32]}>
        <MeshDistortMaterial 
          color={color}
          emissive={color}
          emissiveIntensity={1.5}
          speed={6} 
          distort={0.4 + score * 0.6}
          radius={1}
        />
      </Sphere>
    </RigidBody>
  )
}
