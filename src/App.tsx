import { useCallback, useState } from "react";
import "./App.css";

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin } from "@pixiv/three-vrm";
import XRCanvas from "./components/XRCanvas";

type VrmFile = {
  id: string; // 一意のID
  url: string; // object URL (VRMデータ本体)
  name: string; // ファイル名
  thumbnailUrl: string; // サムネイルのData URL
};

const DEFAULT_THUMBNAIL_URL =
  "https://placehold.co/100x100/eeeeee/888888?text=Loading";
const FALLBACK_THUMBNAIL_URL =
  "https://placehold.co/100x100/eeeeee/888888?text=No+Thumb";

/**
 * VRMファイルからサムネイルを抽出し、Data URLを返す非同期関数。
 * @param vrmFile VRMファイルのFileオブジェクト
 * @returns サムネイルのData URLまたはフォールバックURL
 */
const extractVrmThumbnail = (vrmFile: File): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const buffer = event.target?.result as ArrayBuffer;

      const loader = new GLTFLoader();
      const vrmLoader = new VRMLoaderPlugin(loader, {
        autoUpdateHumanBones: false,
      });
      loader.register(() => vrmLoader);

      loader.parse(
        buffer,
        "", // ベースURLは不要
        (gltf) => {
          try {
            const vrm = (gltf as GLTF).userData.vrm;
            if (!vrm || !vrm.meta || !vrm.meta.texture) {
              console.warn("VRMメタデータまたはサムネイルが見つかりません。");
              resolve(FALLBACK_THUMBNAIL_URL);
              return;
            }

            const texture = vrm.meta.texture as THREE.Texture;
            const image = texture.image as HTMLImageElement | ImageBitmap;

            if (!image) {
              console.warn("テクスチャ画像が空です。");
              resolve(FALLBACK_THUMBNAIL_URL);
              return;
            }

            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d");

            if (!context) {
              console.error("Canvas 2Dコンテキストの取得に失敗。");
              resolve(FALLBACK_THUMBNAIL_URL);
              return;
            }

            canvas.width = image.width || 100;
            canvas.height = image.height || 100;

            context.translate(0, canvas.height);
            context.scale(1, -1);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            resolve(canvas.toDataURL("image/png"));
          } catch (e) {
            console.error("VRMサムネイル描画エラー:", e);
            resolve(FALLBACK_THUMBNAIL_URL);
          }
        },
        (error) => {
          console.error("VRMファイルのパースエラー:", error);
          resolve(FALLBACK_THUMBNAIL_URL);
        },
      );
    };

    reader.onerror = (error) => {
      console.error("FileReaderエラー:", error);
      resolve(FALLBACK_THUMBNAIL_URL);
    };

    reader.readAsArrayBuffer(vrmFile);
  });
};

export default function Home() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [vrmUrl, setVrmUrl] = useState<string | null>(null);
  const [vrmFiles, setVrmFiles] = useState<VrmFile[]>([]);
  const [selectedVrmId, setSelectedVrmId] = useState<string | null>(null);

  const handleMenuToggle = useCallback(() => {
    setIsMenuOpen((prev) => !prev);
  }, []);

  const handleCloseMenu = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  const handleVrmUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const newVrmObjectUrl = URL.createObjectURL(file);
      const tempId = Date.now().toString();

      const tempVrmFile: VrmFile = {
        id: tempId,
        url: newVrmObjectUrl,
        name: file.name,
        thumbnailUrl: DEFAULT_THUMBNAIL_URL, // 仮のURL
      };
      setVrmFiles((prev) => [...prev, tempVrmFile]);

      try {
        //const thumbnailUrl = await extractVrmThumbnail(file);
        const thumbnailUrl = "/vite.svg";

        setVrmFiles((prevFiles) =>
          prevFiles.map((f) =>
            f.id === tempId ? { ...f, thumbnailUrl: thumbnailUrl } : f,
          ),
        );

        setVrmUrl(newVrmObjectUrl);
        setSelectedVrmId(tempId);

        console.log(
          "VRMファイルアップロード完了。ロードを開始します:",
          newVrmObjectUrl,
        );
      } catch (error) {
        console.error("VRM処理中にエラーが発生しました:", error);
        // エラー発生時は作成したObject URLを解放し、リストから削除
        URL.revokeObjectURL(newVrmObjectUrl);
        setVrmFiles((prevFiles) => prevFiles.filter((f) => f.id !== tempId));
      } finally {
        event.target.value = "";
      }
    },
    [],
  );

  // ギャラリーからVRMを選択してメインエリアに表示
  const handleVrmSelect = useCallback((vrmFile: VrmFile) => {
    setVrmUrl(vrmFile.url);
    setSelectedVrmId(vrmFile.id);
  }, []);

  // ギャラリーからVRMを削除
  const handleVrmDelete = useCallback(
    (idToDelete: string) => {
      setVrmFiles((prevFiles) => {
        const fileToDelete = prevFiles.find((f) => f.id === idToDelete);

        // 該当ファイルが見つかったらVRMデータ本体のObject URLを解放
        if (fileToDelete) {
          URL.revokeObjectURL(fileToDelete.url);
          console.log(
            "VRMファイルのObject URLを解放しました:",
            fileToDelete.url,
          );
        }

        const newFiles = prevFiles.filter((f) => f.id !== idToDelete);

        // 削除されたVRMが現在表示中のものだった場合、メインエリア表示をクリア
        if (selectedVrmId === idToDelete) {
          setVrmUrl(null);
          setSelectedVrmId(null);
        }

        return newFiles;
      });
    },
    [selectedVrmId],
  );

  const canvasWrapperClass = `canvas-wrapper ${vrmUrl ? "has-image" : ""}`;
  const menuButtonClass = `menu-button ${isMenuOpen ? "is-open" : ""}`;
  const sidebarMenuClass = `sidebar-menu ${isMenuOpen ? "slide-enter-active" : "slide-leave-active slide-leave-to"}`;
  const overlayClass = `sidebar-overlay ${isMenuOpen ? "fade-enter-active" : "fade-leave-active fade-leave-to"}`;

  return (
    <>
      <header>
        <h1>推しふぉと！</h1>
        <button
          className={menuButtonClass}
          aria-label="メニュー開閉"
          onClick={handleMenuToggle}
        ></button>
      </header>

      <main className="main-content">
        <div className="main-column-left">
          <div className={canvasWrapperClass}>
            {!vrmUrl ? (
              <div className="canvas-placeholder">
                VRMモデルを選択してください．
              </div>
            ) : (
              <XRCanvas vrmUrl={vrmUrl} />
            )}
          </div>

          <div className="canvas-controls">
            <button
              className="btn btn-del-selected"
              title="選択した推しを削除"
              onClick={() => selectedVrmId && handleVrmDelete(selectedVrmId)}
              disabled={!selectedVrmId}
            >
              <span className="material-symbols-rounded">delete</span>
              <span className="button-text">削除</span>
            </button>
            <button className="btn btn-save" title="画像を保存">
              <span className="material-symbols-rounded">download</span>
              <span className="button-text">保存</span>
            </button>
          </div>
        </div>

        {/* ギャラリーエリア */}
        <div className="main-column-right">
          <div className="gallery oshi-gallery">
            <div className="gallery-header">
              <div className="gallery-header-info">
                <h3>推しVRM</h3>
                <p>(登録数: {vrmFiles.length})</p>
              </div>
            </div>
            <div className="gallery-container">
              <ul>
                {/* ギャラリー項目を動的にレンダリング */}
                {vrmFiles.map((file) => (
                  <li
                    key={file.id}
                    className={file.id === selectedVrmId ? "is-selected" : ""}
                  >
                    <img
                      src={file.thumbnailUrl}
                      alt={file.name}
                      className="thumbnail"
                      title={file.name}
                      onClick={() => handleVrmSelect(file)}
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (target.src !== FALLBACK_THUMBNAIL_URL) {
                          target.src = FALLBACK_THUMBNAIL_URL;
                        }
                      }}
                    />
                    <button
                      className="delete-btn"
                      title={`${file.name}を削除`}
                      onClick={() => handleVrmDelete(file.id)}
                    >
                      <span className="material-symbols-rounded">close</span>
                    </button>
                    {file.id === selectedVrmId && (
                      <div className="selected-indicator">選択中</div>
                    )}
                  </li>
                ))}

                {/* ファイル追加ボタン */}
                <li className="gallery-input-wrapper">
                  <div className="gallery-input">
                    <label
                      className="btn"
                      htmlFor="oshi-upload"
                      title="推しVRMを追加"
                    >
                      {/*
                      <span className="material-symbols-rounded">
                        add_photo_alternate
                      </span>
                      */}
                      追加
                    </label>
                    <input
                      id="oshi-upload"
                      className="file-input"
                      type="file"
                      accept=".vrm, model/vrm"
                      onChange={handleVrmUpload}
                    />
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>

      {/* サイドメニューとオーバーレイ */}
      {isMenuOpen && (
        <div
          className={overlayClass}
          onClick={handleCloseMenu} // クリックでメニューを閉じる
        ></div>
      )}

      <nav className={sidebarMenuClass}>
        <h2>メニュー</h2>
        <ul>
          <li>
            <a href="#">設定</a>
          </li>
          <li>
            <a href="#">利用規約</a>
          </li>
        </ul>
      </nav>
    </>
  );
}
