import { ShopState } from '../types';
import { buildPdfFilename, buildShopPosterCanvas, downloadBlob } from './shopPdf';

export async function buildStandaloneHtml5(
  state: ShopState,
  glassCanvas?: HTMLCanvasElement | null
): Promise<{ blob: Blob; filename: string }> {
  const posterCanvas = await buildShopPosterCanvas(state, glassCanvas);
  const posterDataUrl = posterCanvas.toDataURL('image/png');
  const itemsJson = JSON.stringify(
    state.items.slice(0, 6).map((it) => ({
      slotIndex: it.slotIndex,
      dataUrl: it.dataUrl,
      width: it.width,
      height: it.height,
    }))
  );
  const studentTitle = state.studentName.trim()
    ? `${state.studentName.trim()}'s Shop`
    : 'My Shop!';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${studentTitle.replace(/</g, '&lt;')}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: system-ui, -apple-system, sans-serif;
      background: linear-gradient(160deg, #ffe9d6 0%, #fff6e5 48%, #e3f2fd 100%);
      color: #2b211c;
      padding: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .layout {
      width: 100%;
      max-width: 1280px;
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 24px;
      align-items: stretch;
    }
    @media (max-width: 900px) {
      .layout { grid-template-columns: 1fr; }
    }
    .panel {
      background: #fff7e6;
      border: 4px solid #2b211c;
      border-radius: 28px;
      padding: 16px;
      box-shadow: 0 16px 36px rgba(43, 33, 28, 0.16);
      display: flex;
      flex-direction: column;
    }
    .poster-img {
      width: 100%;
      height: auto;
      border-radius: 18px;
      border: 3px solid #2b211c;
      display: block;
    }
    .cabinet-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      gap: 12px;
    }
    .cabinet-header h2 {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 800;
    }
    .spin-btn {
      border: 3px solid #2b211c;
      background: #4ade80;
      color: #2b211c;
      font-weight: 800;
      font-size: 0.9rem;
      padding: 8px 16px;
      border-radius: 14px;
      cursor: pointer;
      box-shadow: 0 3px 0 #2b211c;
    }
    .spin-btn:active {
      transform: translateY(2px);
      box-shadow: 0 1px 0 #2b211c;
    }
    .stage {
      flex: 1;
      min-height: 380px;
      border: 3px solid #2b211c;
      border-radius: 20px;
      background: radial-gradient(circle at 50% 45%, #fff2df 0%, #f998a1 65%, #e56272 100%);
      overflow: hidden;
      position: relative;
    }
    #cabinet-canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
  </style>
</head>
<body>
  <main class="layout">
    <section class="panel">
      <img class="poster-img" src="${posterDataUrl}" alt="${studentTitle.replace(/"/g, '&quot;')}" />
    </section>
    <section class="panel">
      <div class="cabinet-header">
        <h2>3D Spinning Glass Cabinet</h2>
        <button id="toggle-spin" class="spin-btn" type="button">Pause Spin</button>
      </div>
      <div class="stage" id="stage"></div>
    </section>
  </main>

  <script src="https://unpkg.com/three@0.175.0/build/three.min.js"></script>
  <script>
    (function () {
      var items = ${itemsJson};
      var stage = document.getElementById('stage');
      var toggleBtn = document.getElementById('toggle-spin');
      var spinning = true;

      toggleBtn.addEventListener('click', function () {
        spinning = !spinning;
        toggleBtn.textContent = spinning ? 'Pause Spin' : 'Resume Spin';
      });

      if (!window.THREE) {
        stage.innerHTML = '<p style="padding:24px;font-weight:700;text-align:center;">Open with internet access to load 3D Three.js viewer.</p>';
        return;
      }

      var w = stage.clientWidth || 520;
      var h = stage.clientHeight || 420;
      var renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.setClearColor(0x000000, 0);
      stage.appendChild(renderer.domElement);

      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(30, w / h, 0.1, 100);
      camera.position.set(0, 1.55, 9.6);
      camera.lookAt(0, -0.05, 0);

      scene.add(new THREE.AmbientLight(0xffffff, 1.25));
      var keyLight = new THREE.DirectionalLight(0xfff9ee, 1.2);
      keyLight.position.set(3, 6, 5);
      scene.add(keyLight);

      var group = new THREE.Group();
      scene.add(group);

      var W = 5.4, H = 2.05, D = 1.65;
      var woodMat = new THREE.MeshStandardMaterial({ color: 0xa4805d, roughness: 0.65 });
      var darkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c25, roughness: 0.8 });
      var glassBackMat = new THREE.MeshPhysicalMaterial({ color: 0x69b8c8, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
      var glassFrontMat = new THREE.MeshPhysicalMaterial({ color: 0xb8eff7, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
      var shelfMat = new THREE.MeshPhysicalMaterial({ color: 0xaee9f2, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });

      var baseLower = new THREE.Mesh(new THREE.BoxGeometry(W + 0.32, 0.16, D + 0.26), darkMat);
      baseLower.position.set(0, -H / 2 - 0.12, 0);
      group.add(baseLower);

      var baseUpper = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.14, D + 0.16), woodMat);
      baseUpper.position.set(0, -H / 2 + 0.01, 0);
      group.add(baseUpper);

      var floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ color: 0x77b9c7, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.set(0, -H / 2 + 0.09, 0);
      floorMesh.renderOrder = 2;
      group.add(floorMesh);

      var t = 0.085;
      [[0, H/2, D/2, W+0.14, t, t], [0, H/2, -D/2, W+0.14, t, t], [-W/2, H/2, 0, t, t, D+0.06], [W/2, H/2, 0, t, t, D+0.06]].forEach(function (b) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(b[3], b[4], b[5]), woodMat);
        m.position.set(b[0], b[1], b[2]);
        group.add(m);
      });

      [[-W/2, D/2], [W/2, D/2], [-W/2, -D/2], [W/2, -D/2]].forEach(function (p) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.08, H, 0.08), woodMat);
        post.position.set(p[0], 0, p[1]);
        group.add(post);
      });

      var shelf = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.04, D - 0.12), shelfMat);
      shelf.position.set(0, 0.02, 0);
      shelf.renderOrder = 2;
      group.add(shelf);

      var backG = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassBackMat);
      backG.position.set(0, 0, -D/2);
      backG.renderOrder = 1;
      group.add(backG);

      var leftG = new THREE.Mesh(new THREE.PlaneGeometry(D, H), glassBackMat);
      leftG.rotation.y = Math.PI / 2;
      leftG.position.set(-W/2, 0, 0);
      leftG.renderOrder = 1;
      group.add(leftG);

      var rightG = new THREE.Mesh(new THREE.PlaneGeometry(D, H), glassBackMat);
      rightG.rotation.y = -Math.PI / 2;
      rightG.position.set(W/2, 0, 0);
      rightG.renderOrder = 1;
      group.add(rightG);

      var loader = new THREE.TextureLoader();
      var colX = [-1.62, 0, 1.62];
      var topY = 0.045;
      var botY = -H / 2 + 0.095;

      items.forEach(function (item) {
        var isTop = item.slotIndex < 3;
        var col = item.slotIndex % 3;
        var shelfY = isTop ? topY : botY;
        var x = colX[col] || 0;
        var ratio = Math.min(1.38 / Math.max(item.width, 1), 0.80 / Math.max(item.height, 1));
        var pw = item.width * ratio;
        var ph = item.height * ratio;

        loader.load(item.dataUrl, function (tex) {
          tex.colorSpace = THREE.SRGBColorSpace;
          var mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(pw, ph),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide })
          );
          mesh.position.set(x, shelfY + ph / 2 + 0.006, 0);
          mesh.renderOrder = 3;
          group.add(mesh);
        });
      });

      var topG = new THREE.Mesh(new THREE.PlaneGeometry(W, D), shelfMat);
      topG.rotation.x = -Math.PI / 2;
      topG.position.set(0, H/2, 0);
      topG.renderOrder = 4;
      group.add(topG);

      var frontG = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassFrontMat);
      frontG.position.set(0, 0, D/2);
      frontG.renderOrder = 4;
      group.add(frontG);

      var last = performance.now();
      function animate(now) {
        requestAnimationFrame(animate);
        var dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (spinning) {
          group.rotation.y += dt * 0.9;
        }
        renderer.render(scene, camera);
      }
      requestAnimationFrame(animate);

      window.addEventListener('resize', function () {
        var nw = stage.clientWidth || 520;
        var nh = stage.clientHeight || 420;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      });
    })();
  </script>
</body>
</html>`;

  const filename = buildPdfFilename(state).replace(/\.pdf$/i, '.html');
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  return { blob, filename };
}

export async function exportStandaloneHtml5(
  state: ShopState,
  glassCanvas?: HTMLCanvasElement | null
): Promise<string> {
  const { blob, filename } = await buildStandaloneHtml5(state, glassCanvas);
  downloadBlob(blob, filename);
  return filename;
}
