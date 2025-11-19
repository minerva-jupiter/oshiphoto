import React, { useState, Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import {
  XR,
  XROrigin,
  createXRStore,
  useXRHitTest,
  useXR,
} from "@react-three/xr";
import { Matrix4, Vector3 } from "three";
import VrmModel from "./VrmModel";
import type { UrlProps } from "./XRCanvas";

const customStore = createXRStore({
  // 平面検知を明示的に有効化
  planeDetection: true,
  // ヒットテストを明示的に有効化
  hitTest: true,
  // ARセッションの場合、バウンディングなしのフロア参照空間を使う
  //  originReferenceSpace: "local-floor",
  // コントローラーが不要な場合は無効化も可能 (ARでは一般的に使用しない)
  controller: false,
  //requiredFeatures: ["hit-test"],
});

interface ARPlacementProps {
  onPlace: (position: Vector3) => void;
}

const matrixHelper = new Matrix4();
const hitTestPositionHelper = new Vector3();

const ARPlacement: React.FC<ARPlacementProps> = ({ onPlace }) => {
  const [previewPosition, setPreviewPosition] = useState<Vector3 | null>(null);

  const { session, mode } = useXR((state) => ({
    session: state.session,
    mode: state.mode,
  }));

  useXRHitTest(
    (results, getWorldMatrix) => {
      if (results.length > 0) {
        getWorldMatrix(matrixHelper, results[0]);

        const position =
          hitTestPositionHelper.setFromMatrixPosition(matrixHelper);

        setPreviewPosition(position.clone());
      } else {
        setPreviewPosition(null);
      }
    },
    "viewer",
    "plane",
  );

  const isPresenting = mode !== null;

  useEffect(() => {
    if (session && isPresenting) {
      const handleSelect = () => {
        if (previewPosition) {
          onPlace(previewPosition.clone());
        }
      };

      session.addEventListener("select", handleSelect);

      return () => {
        session.removeEventListener("select", handleSelect);
      };
    }
  }, [session, previewPosition, onPlace, isPresenting]); // isPresenting も依存配列に追加

  if (!isPresenting) {
    return null;
  }

  return (
    <XROrigin>
      <Suspense fallback={null}>
        {/* プレビューモデル */}
        {previewPosition && (
          <mesh position={previewPosition}>
            <ringGeometry args={[0.05, 0.1, 32]} />
            <meshBasicMaterial
              color="yellow"
              transparent
              opacity={0.7}
              rotation-x={-Math.PI / 2}
            />
          </mesh>
        )}
      </Suspense>
    </XROrigin>
  );
};

const ARContainer: React.FC<UrlProps> = ({ vrmUrl }) => {
  const [placedObjects, setPlacedObjects] = useState<Vector3[]>([]);

  const handlePlaceVrm = (position: Vector3) => {
    setPlacedObjects((prev) => [...prev, position]);
    console.log(
      `VRMモデルを ${position.x.toFixed(2)}, ${position.y.toFixed(2)}, ${position.z.toFixed(2)} に配置しました。`,
    );
  };

  return (
    <div>
      <button style={{}} onClick={() => customStore.enterAR()}>
        Enter AR
      </button>

      <Canvas>
        <XR store={customStore}>
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 10]} intensity={1} />

          {/* プレビューと配置ロジック */}
          <ARPlacement onPlace={handlePlaceVrm} />

          {/* 確定配置されたVRMモデルのレンダリング */}
          <Suspense fallback={null}>
            {placedObjects.map((position, index) => (
              <VrmModel
                key={index}
                vrmUrl={vrmUrl}
                position={[position.x, position.y, position.z]}
              />
            ))}
          </Suspense>
        </XR>
      </Canvas>
    </div>
  );
};

export default ARContainer;
