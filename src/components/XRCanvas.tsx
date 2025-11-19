import React, { Suspense, useState, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import ARContainer from "./ARContent"; // ARモード
import VrmModel from "./VrmModel";
import { OrbitControls } from "@react-three/drei"; // 通常モードでモデルを操作できるように

export interface UrlProps {
  vrmUrl: string;
}

const NonARContent: React.FC<UrlProps> = ({ vrmUrl }) => (
  <Canvas style={{ height: "70vh" }}>
    <ambientLight intensity={0.5} />
    <directionalLight position={[10, 10, 10]} intensity={1} />
    <OrbitControls />

    <Suspense fallback={null}>
      <VrmModel vrmUrl={vrmUrl} position={[0, 0, 0]} />
    </Suspense>
  </Canvas>
);
type ARSupportStatus = {
  isSupported: boolean;
  isLoading: boolean;
};

const checkARSupport = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (!navigator.xr) {
      resolve(false); // WebXR APIなし
      return;
    }

    const sessionConfig: XRSessionInit = {
      requiredFeatures: [
        "hit-test", // ヒットテストの要求
        "plane-detection", // 平面検知の要求
      ],
    };

    navigator.xr
      .requestSession("immersive-ar", sessionConfig)
      .then(async (session) => {
        await session.end();
      })
      .catch((error) => {
        console.error("isSessionSupported check failed:", error);
        resolve(false); // エラー時（サポートされていない）
      });
  });
};

const useARSupport = (): ARSupportStatus => {
  const [status, setStatus] = useState<ARSupportStatus>({
    isSupported: false,
    isLoading: true,
  });

  useEffect(() => {
    let isMounted = true; // クリーンアップ時に状態更新を防ぐフラグ

    checkARSupport().then((supported) => {
      if (isMounted) {
        setStatus({
          isSupported: supported,
          isLoading: false,
        });
      }
    });

    return () => {
      isMounted = false; // アンマウント時にフラグを下ろす
    };
  }, []); // 依存配列が空なので、マウント時のみ実行

  return status;
};

const XRCanvas: React.FC<UrlProps> = ({ vrmUrl }) => {
  const { isSupported, isLoading } = useARSupport();

  if (isLoading) {
    return <div style={{ padding: 20 }}>ARサポートをチェック中...</div>;
  }
  if (isSupported) {
    console.log("AR is supported");
    return <ARContainer vrmUrl={vrmUrl} />;
  } else {
    console.log("AR is not supported");
    return <NonARContent vrmUrl={vrmUrl} />;
  }
};

export default XRCanvas;
