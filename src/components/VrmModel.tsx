import React, { useRef, useEffect } from "react";
import { useLoader, useFrame } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/Addons.js";
import { VRM, VRMLoaderPlugin } from "@pixiv/three-vrm";
import { Group } from "three";

interface VrmModelProps {
  vrmUrl: string;
  position: [number, number, number];
  rotation?: [number, number, number];
}

const VrmModel: React.FC<VrmModelProps> = ({
  vrmUrl,
  position,
  rotation = [0, 0, 0],
}) => {
  const groupRef = useRef<Group>(null);

  const gltf = useLoader(GLTFLoader, vrmUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });

  // VRMインスタンスは gltf.userData.vrm に格納される
  const vrm = gltf.userData.vrm as VRM | undefined;

  useEffect(() => {
    if (vrm && groupRef.current) {
      groupRef.current.add(vrm.scene);

      vrm.scene.traverse((object) => {
        object.frustumCulled = false;
      });
    }

    return () => {
      if (vrm && groupRef.current) {
        groupRef.current.remove(vrm.scene);
      }
    };
  }, [vrm]);

  // VRMのアップデートを毎フレーム実行 (SpringBone、リップシンクなどに必要)
  useFrame((state, delta) => {
    if (vrm) {
      vrm.update(delta);
    }
  });

  // R3Fの標準的なGroupコンポーネントとして配置
  return <group ref={groupRef} position={position} rotation={rotation} />;
};

export default VrmModel;
