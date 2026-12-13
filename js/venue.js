// ============================================
// 会場装飾（Three.js）
// ============================================

import { debugLog } from './utils.js?v=design-v2b-20261213';

const THREE = window.THREE;

let scene;
let ledScreen;
let movingLights = [];
let speakerSpotlights = [];
let speakerFloorLights = [];
let lightTime = 0;
let mobileVenue = false;

// 照明
let ambientLight;
let roomBrightness = 0.6; // デフォルト60%

// デフォルト背景をIMG_9719に変更
let stageBackgroundUrl = 'https://raw.githubusercontent.com/kimura-jane/meta/main/stage/IMG_9719.jpeg';

// 背景リスト
const STAGE_BACKGROUNDS = [
    { name: 'IMG_9719', file: 'IMG_9719.jpeg' },
    { name: 'IMG_3206', file: 'IMG_3206.jpeg', isRoot: true },
    { name: 'IMG_0967', file: 'IMG_0967.png' },
    { name: 'IMG_3273', file: 'IMG_3273.jpeg' },
    { name: 'IMG_3274', file: 'IMG_3274.jpeg' },
    { name: 'IMG_3275', file: 'IMG_3275.jpeg' }
];

export function getStageBackgrounds() {
    return STAGE_BACKGROUNDS;
}

export function initVenue(sceneInstance, options = {}) {
    scene = sceneInstance;
    mobileVenue = !!options.mobile;
}

export function createAllVenue() {
    createLighting();
    createZeppFloor();
    createZeppStage();
    createVenueWalls();
    createTruss();
    createMovingLights();
    createBarrier();
    createSideSpeakers();
    // No disco-ball light overload; stage fixtures carry the concert lighting.
    createSpeakerSpotlights();
}

export function animateVenue(delta = 1 / 60) {
    lightTime += 1.2 * delta;
    
    movingLights.forEach((ml) => {
        const swingX = Math.sin(lightTime + ml.phase) * 3;
        const swingZ = Math.cos(lightTime * 0.7 + ml.phase) * 2;
        ml.light.target.position.set(ml.baseX + swingX, 0, 2 + swingZ);
    });


}

// --------------------------------------------
// 照明設定
// --------------------------------------------
function createLighting() {
    // 環境光（部屋全体の明るさ）
    ambientLight = new THREE.AmbientLight(0x444466, roomBrightness);
    scene.add(ambientLight);
    
    // ヘミスフィアライト（上下からの柔らかい光）
    const hemiLight = new THREE.HemisphereLight(0xfff2e6, 0x77788d, 0.95);
    scene.add(hemiLight);
    // Neutral key light makes skin and clothing readable between moving stage lights.
    const keyLight=new THREE.DirectionalLight(0xfff3e7,.75);
    keyLight.position.set(3,6,5);scene.add(keyLight);
    const rimLight=new THREE.DirectionalLight(0xd5e1ff,.36);
    rimLight.position.set(-3,4,-5);scene.add(rimLight);
    
    debugLog(`照明初期化: 明るさ ${Math.round(roomBrightness * 100)}%`, 'success');
}

export function setRoomBrightness(value) {
    roomBrightness = value;
    if (ambientLight) {
        ambientLight.intensity = value;
    }
    debugLog(`部屋の明るさ変更: ${Math.round(value * 100)}%`, 'info');
}

export function getRoomBrightness() {
    return roomBrightness;
}

// --------------------------------------------
// 登壇者用スポットライト
// --------------------------------------------
function createSpeakerSpotlights() {
    const spotConfigs = [
        { offsetX: -5, offsetZ: 4, color: 0xffdfbd },
        { offsetX: 5, offsetZ: 4, color: 0xc6d9ed },
        { offsetX: 0, offsetZ: -3, color: 0xffffff }
    ];
    
    spotConfigs.forEach((config) => {
        const spotlight = new THREE.SpotLight(
            config.color,
            0,
            20,
            Math.PI / 8,
            0.5,
            1
        );
        spotlight.position.set(config.offsetX, 10, config.offsetZ);
        spotlight.castShadow = true;
        
        const target = new THREE.Object3D();
        target.position.set(0, 0, -5);
        scene.add(target);
        spotlight.target = target;
        scene.add(spotlight);
        
        speakerSpotlights.push({
            light: spotlight,
            target: target,
            offsetX: config.offsetX,
            offsetZ: config.offsetZ
        });
    });
    
    debugLog('登壇者スポットライト作成', 'success');
}

export function updateSpeakerSpotlights(speakers) {
    // 既存の床ライトをクリア
    speakerFloorLights.forEach(light => {
        scene.remove(light);
        if (light.geometry) light.geometry.dispose();
        if (light.material) light.material.dispose();
    });
    speakerFloorLights = [];
    
    if (!speakers || speakers.length === 0) {
        speakerSpotlights.forEach(s => {
            s.light.intensity = 0;
        });
        return;
    }
    
    // 各登壇者に床の光の円を追加
    const floorColors = [0xe3c79b, 0xbacddd, 0xffffff];
    speakers.forEach((sp, idx) => {
        for (let i = 0; i < 1; i++) {
            const radius = 0.8 - i * 0.2;
            const opacity = 0.17;
            const circle = new THREE.Mesh(
                new THREE.CircleGeometry(radius, 32),
                new THREE.MeshBasicMaterial({
                    color: floorColors[idx % floorColors.length],
                    transparent: true,
                    opacity: opacity
                })
            );
            circle.rotation.x = -Math.PI / 2;
            circle.position.set(sp.x, 1.21 + i * 0.01, sp.z);
            scene.add(circle);
            speakerFloorLights.push(circle);
        }
    });
    
    // 登壇者の中心位置を計算
    let centerX = 0, centerZ = 0;
    speakers.forEach(sp => {
        centerX += sp.x;
        centerZ += sp.z;
    });
    centerX /= speakers.length;
    centerZ /= speakers.length;
    
    // 各スポットライトを更新
    speakerSpotlights.forEach((s) => {
        s.light.position.set(
            centerX + s.offsetX,
            10,
            centerZ + s.offsetZ
        );
        s.target.position.set(centerX, 1.5, centerZ);
        s.light.intensity = Math.min(4, 2 + speakers.length * 0.5);
    });
}

// --------------------------------------------
// Zepp風フロア
// --------------------------------------------
function createZeppFloor() {
    // A continuous matte wood floor with subtle board seams. No random
    // coloured circles or luminous grids; walkable dimensions unchanged.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30),
        new THREE.MeshStandardMaterial({color:0x57483a,roughness:.89,metalness:0}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    const seam=new THREE.MeshStandardMaterial({color:0x463a30,roughness:1});
    const seams=new THREE.InstancedMesh(new THREE.BoxGeometry(.018,.002,30),seam,49);
    const o=new THREE.Object3D();
    for(let i=0;i<49;i++){o.position.set(-14.4+i*.6,.003,0);o.updateMatrix();seams.setMatrixAt(i,o.matrix);}
    seams.instanceMatrix.needsUpdate=true;scene.add(seams);
}

// --------------------------------------------
// 会場の壁
// --------------------------------------------
function createVenueWalls() {
    const plaster=new THREE.MeshStandardMaterial({color:0x37332f,roughness:1});
    const timber=new THREE.MeshStandardMaterial({color:0x6a4d36,roughness:.88});
    const acoustic=new THREE.MeshStandardMaterial({color:0x242628,roughness:1});
    function box(w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);scene.add(m);return m;}
    box(30,10,.24,0,5,15,plaster);
    box(30,10,.24,0,5,-10,acoustic);
    for(const x of [-14,14]){
        box(.24,10,30,x,5,0,plaster);
        box(.28,.28,30,x,1.0,0,timber);
        for(let z=-10;z<=14;z+=4){
            box(.36,9,.32,x,4.5,z,timber);
            if(z>-10)box(.16,3.8,3.2,x+(x<0?.16:-.16),4.1,z-2,acoustic);
        }
    }
    for(let x=-12;x<=12;x+=4)box(.26,9,.34,x,4.5,14.75,timber);
    box(30,.18,30,0,10,0,acoustic);
    // Exposed timber roof rhythm, inspired by a pit dwelling, outside movement space.
    for(let z=-8;z<=12;z+=4)box(28,.34,.30,0,9.60,z,timber);
    const wallLamp=new THREE.MeshBasicMaterial({color:0xc9a779});
    for(const x of [-13.72,13.72])for(const z of [-4,4,12]){
        box(.12,.28,.72,x,2.5,z,wallLamp);
    }
}

// --------------------------------------------
// 幾何学模様のライトパネル
// --------------------------------------------


// --------------------------------------------
// ミラーボール
// --------------------------------------------


// --------------------------------------------
// Zepp風ステージ
// --------------------------------------------
function createZeppStage() {
    const stageGeometry = new THREE.BoxGeometry(16, 1.2, 6);
    const stageMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x34302b, roughness: 0.82, metalness: 0.08
    });
    const stage = new THREE.Mesh(stageGeometry, stageMaterial);
    stage.position.set(0, 0.6, -6);
    stage.castShadow = true;
    stage.receiveShadow = true;
    scene.add(stage);

    const edgeMaterial = new THREE.MeshBasicMaterial({ color: 0xd4ae7b });
    const stageEdge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.1, 0.1), edgeMaterial);
    stageEdge.position.set(0, 1.25, -3.05);
    scene.add(stageEdge);

    const underLight = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xb48d61, transparent: true, opacity: 0.16 })
    );
    underLight.rotation.x = -Math.PI / 2;
    underLight.position.set(0, 0.02, -3.2);
    scene.add(underLight);

    const frame = new THREE.Mesh(
        new THREE.BoxGeometry(14.4, 6.4, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x111111 })
    );
    frame.position.set(0, 4, -9.2);
    scene.add(frame);

    const screenGeometry = new THREE.PlaneGeometry(14, 6);
    const screenMaterial = new THREE.MeshBasicMaterial({ color: 0x252525, side: THREE.FrontSide });
    ledScreen = new THREE.Mesh(screenGeometry, screenMaterial);
    ledScreen.position.set(0, 4, -9);
    scene.add(ledScreen);
    
    const loader = new THREE.TextureLoader();
    loader.load(stageBackgroundUrl, function(texture) {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.anisotropy = 16;
        
        ledScreen.material.dispose();
        ledScreen.material = new THREE.MeshBasicMaterial({ 
            map: texture, 
            side: THREE.FrontSide
        });
        debugLog('背景画像ロード成功', 'success');
    }, undefined, function(err) {
        debugLog('背景画像ロード失敗: ' + err, 'warn');
    });

    const stageLight = new THREE.SpotLight(0xffffff, 3, 20, Math.PI / 4, 0.5);
    stageLight.position.set(0, 8, -3);
    stageLight.target.position.set(0, 1, -5);
    scene.add(stageLight);
    scene.add(stageLight.target);
}

// --------------------------------------------
// 背景変更
// --------------------------------------------
export function changeStageBackground(imageUrl) {
    stageBackgroundUrl = imageUrl;
    const loader = new THREE.TextureLoader();
    loader.load(imageUrl, function(texture) {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.anisotropy = 16;
        
        if (ledScreen) {
            ledScreen.material.dispose();
            ledScreen.material = new THREE.MeshBasicMaterial({ 
                map: texture, 
                side: THREE.FrontSide
            });
            debugLog('背景変更成功', 'success');
        }
    }, undefined, function(err) {
        debugLog('背景変更失敗: ' + err, 'warn');
    });
}

// --------------------------------------------
// トラス
// --------------------------------------------
function createTruss() {
    const trussMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x333333, roughness: 0.5, metalness: 0.8
    });

    const mainTruss = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 0.3), trussMaterial);
    mainTruss.position.set(0, 8, -5);
    scene.add(mainTruss);

    const frontTruss = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 0.3), trussMaterial);
    frontTruss.position.set(0, 7, 0);
    scene.add(frontTruss);

    [-9, 9].forEach(x => {
        const sideTruss = new THREE.Mesh(new THREE.BoxGeometry(0.3, 8, 0.3), trussMaterial);
        sideTruss.position.set(x, 4, -5);
        scene.add(sideTruss);
    });
}

// --------------------------------------------
// ムービングライト
// --------------------------------------------
function createMovingLights() {
    const colors=[0xffdcb4,0xc6d9ed,0xfff0dc,0xc6d9ed,0xffdcb4];
    for(let i=0;i<5;i++){
        const x=-6+i*3;
        const body=new THREE.Mesh(new THREE.CylinderGeometry(.20,.26,.42,12),new THREE.MeshStandardMaterial({color:0x292b2d,roughness:.8}));
        body.position.set(x,7.7,-5);scene.add(body);
        const lens=new THREE.Mesh(new THREE.CircleGeometry(.16,20),new THREE.MeshBasicMaterial({color:colors[i]}));
        lens.rotation.x=Math.PI/2;lens.position.set(x,7.47,-5);scene.add(lens);
        // Keep the same live lighting capability with fewer shadow-casting lights.
        if(mobileVenue && i%2===1)continue;
        const light=new THREE.SpotLight(colors[i],2.1,25,Math.PI/6,.7,1);
        light.position.set(x,7.5,-5);light.target.position.set(x,0,2);
        scene.add(light,light.target);movingLights.push({light,baseX:x,phase:i*.5});
    }
}

// --------------------------------------------
// バリケード
// --------------------------------------------
function createBarrier() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.5, metalness: 0.7 });
    for (let x = -7; x <= 7; x += 2) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), mat);
        post.position.set(x, 0.5, -2);
        scene.add(post);
        if (x < 7) {
            const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 8), mat);
            rail.rotation.z = Math.PI / 2;
            rail.position.set(x + 1, 0.8, -2);
            scene.add(rail);
        }
    }
}

// --------------------------------------------
// サイドスピーカー
// --------------------------------------------
function createSideSpeakers() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.3 });
    [-7.5, 7.5].forEach(x => {
        const speaker = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 1), mat);
        speaker.position.set(x, 2.5, -4);
        scene.add(speaker);

        const grill = new THREE.Mesh(
            new THREE.PlaneGeometry(1.3, 2.3),
            new THREE.MeshBasicMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide })
        );
        grill.position.set(x, 2.5, -3.49);
        scene.add(grill);
        const rimMat=new THREE.MeshStandardMaterial({color:0x363638,roughness:.86});
        const driverMat=new THREE.MeshStandardMaterial({color:0x151617,roughness:.96});
        for(const [dy,r] of [[.57,.34],[-.45,.43]]){
          const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.027,8,24),rimMat);
          ring.position.set(x,2.5+dy,-3.47);scene.add(ring);
          const driver=new THREE.Mesh(new THREE.CircleGeometry(r*.92,24),driverMat);
          driver.position.set(x,2.5+dy,-3.46);scene.add(driver);
        }
        const sub = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 1.2), mat);
        sub.position.set(x, 0.6, -4);
        scene.add(sub);
    });
}
