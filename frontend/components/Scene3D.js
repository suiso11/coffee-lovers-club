"use client"
import { Canvas } from '@react-three/fiber'
import { Stars, PerspectiveCamera } from '@react-three/drei'
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier'
import NoiseObject from './NoiseObject'
import { useEffect, useState, Suspense } from 'react'

export default function Scene3D({ data, isFleeing, shakeIntensity }) {
  const [objects, setObjects] = useState([])

  useEffect(() => {
    if (data?.count > 0) {
      const newObjs = Array.from({ length: Math.min(data.count * 5, 50) }).map((_, i) => ({
        id: i,
        position: [
          (Math.random() - 0.5) * 6, 
          10 + Math.random() * 10,
          (Math.random() - 0.5) * 3
        ]
      }))
      setObjects(newObjs)
    } else {
      setObjects([])
    }
  }, [data])

  return (
    <div className="fixed inset-0 z-0 bg-[#f8f6f6] pointer-events-none">
      <Suspense fallback={null}>
        <Canvas shadows>
          <PerspectiveCamera makeDefault position={[0, 0, 10]} />
          <ambientLight intensity={1.5} />
          {/* 明るい環境に合わせた暖色の光 */}
          <pointLight position={[10, 10, 10]} intensity={2} color="#d44211" />
          <pointLight position={[-10, -10, -10]} intensity={1} color="#ffffff" />
          
          {/* 白背景に合わせて星を少し淡く、または粒子のように */}
          <Stars radius={100} depth={50} count={1000} factor={4} saturation={0} fade speed={0.5} />
          
          <Physics gravity={[0, -9.8, 0]}>
            <RigidBody type="fixed" position={[0, -5, 0]}>
              <CuboidCollider args={[10, 0.5, 10]} />
            </RigidBody>
            <RigidBody type="fixed" position={[-5, 0, 0]}>
              <CuboidCollider args={[0.5, 10, 10]} />
            </RigidBody>
            <RigidBody type="fixed" position={[5, 0, 0]}>
              <CuboidCollider args={[0.5, 10, 10]} />
            </RigidBody>
            <RigidBody type="fixed" position={[0, 0, -5]}>
              <CuboidCollider args={[10, 10, 0.5]} />
            </RigidBody>
            
            {!isFleeing && (
              <RigidBody type="fixed" position={[0, 10, 0]}>
                <CuboidCollider args={[10, 0.5, 10]} />
              </RigidBody>
            )}

            {objects.map((obj) => (
              <NoiseObject 
                key={obj.id} 
                score={data.score || 0.73} 
                position={obj.position} 
                isFleeing={isFleeing}
                shakeIntensity={shakeIntensity}
              />
            ))}
          </Physics>
        </Canvas>
      </Suspense>
    </div>
  )
}
