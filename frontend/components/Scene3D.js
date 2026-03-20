"use client"
import { Canvas } from '@react-three/fiber'
import { Stars, PerspectiveCamera } from '@react-three/drei'
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier'
import NoiseObject from './NoiseObject'
import { useEffect, useState, useRef } from 'react'

export default function Scene3D({ data, isFleeing, shakeIntensity }) {
  const [objects, setObjects] = useState([])
  const containerRef = useRef()

  // 終了時にオブジェクトを生成
  useEffect(() => {
    if (data?.count > 0) {
      const newObjs = Array.from({ length: Math.min(data.count, 40) }).map((_, i) => ({
        id: i,
        position: [
          (Math.random() - 0.5) * 4, 
          5 + Math.random() * 5, // 上から降ってくる
          (Math.random() - 0.5) * 2
        ]
      }))
      setObjects(newObjs)
    } else {
      setObjects([])
    }
  }, [data])

  return (
    <div className="fixed inset-0 z-0 bg-black pointer-events-none">
      <Canvas shadowBlur={10}>
        <PerspectiveCamera makeDefault position={[0, 0, 10]} />
        <ambientLight intensity={1} />
        <pointLight position={[10, 10, 10]} intensity={2} color="#ff3333" />
        <Stars radius={100} depth={50} count={1000} factor={4} saturation={0} fade speed={1} />
        
        <Physics gravity={[0, -9.8, 0]}>
          {/* 見えない容器の壁（床、左、右、前、後） */}
          <RigidBody type="fixed" position={[0, -4.5, 0]}>
            <CuboidCollider args={[5, 0.5, 5]} /> {/* 床 */}
          </RigidBody>
          <RigidBody type="fixed" position={[-3.5, 0, 0]}>
            <CuboidCollider args={[0.5, 10, 5]} /> {/* 左壁 */}
          </RigidBody>
          <RigidBody type="fixed" position={[3.5, 0, 0]}>
            <CuboidCollider args={[0.5, 10, 5]} /> {/* 右壁 */}
          </RigidBody>
          
          {/* 天井（浄化時はこれを取り除くか、蓋を開ける） */}
          {!isFleeing && (
            <RigidBody type="fixed" position={[0, 8, 0]}>
              <CuboidCollider args={[10, 0.5, 10]} />
            </RigidBody>
          )}

          {objects.map((obj) => (
            <NoiseObject 
              key={obj.id} 
              score={data.score || 0.7} 
              position={obj.position} 
              isFleeing={isFleeing}
              shakeIntensity={shakeIntensity}
            />
          ))}
        </Physics>
      </Canvas>
    </div>
  )
}
