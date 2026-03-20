"use client"
import { useRef, useEffect } from 'react'
import { MeshDistortMaterial, Sphere } from '@react-three/drei'
import { RigidBody } from '@react-three/rapier'
import * as THREE from 'three'

export default function NoiseObject({ score, position, isFleeing, shakeIntensity }) {
  const rigidBody = useRef()
  
  // 振り（Shake）を検知した時に衝撃を与える
  useEffect(() => {
    if (rigidBody.current && shakeIntensity > 15) {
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
      rigidBody.current.applyImpulse({ 
        x: (Math.random() - 0.5) * 50, 
        y: 80 + Math.random() * 50, 
        z: (Math.random() - 0.5) * 50 
      }, true)
      rigidBody.current.applyTorqueImpulse({
        x: Math.random() * 10,
        y: Math.random() * 10,
        z: Math.random() * 10
      }, true)
    }
  }, [isFleeing])

  const color = new THREE.Color(`rgb(${Math.floor(score * 155 + 100)}, 40, 50)`)
  
  return (
    <RigidBody ref={rigidBody} position={position} colliders="ball" restitution={0.8}>
      <Sphere args={[0.3, 32, 32]}>
        <MeshDistortMaterial
          color={color}
          speed={isFleeing ? 10 : 2}
          distort={score * 0.5 + 0.2}
          roughness={0.2}
          metalness={0.8}
        />
      </Sphere>
    </RigidBody>
  )
}
