/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ActivePowerUp, GameCharacter, GameSettings, GraphicsQuality } from '../types';
import { audioSystem } from '../utils/audio';

interface ThreeGameCanvasProps {
  status: 'idle' | 'running' | 'paused' | 'gameover';
  score: number;
  distance: number;
  coins: number;
  gems: number;
  character: GameCharacter;
  activePowerUps: ActivePowerUp[];
  settings: GameSettings;
  onCoinsCollected: (count: number) => void;
  onGemsCollected: (count: number) => void;
  onDistanceUpdated: (meters: number) => void;
  onScoreUpdated: (score: number) => void;
  onShieldDestroyed: () => void;
  onHoverboardDestroyed: () => void;
  onGameOver: (finalScore: number, finalCoins: number, finalGems: number, finalDistance: number) => void;
  difficultyMultiplier: number; // gradually increases speed
}

export const ThreeGameCanvas: React.FC<ThreeGameCanvasProps> = ({
  status,
  score,
  distance,
  coins,
  gems,
  character,
  activePowerUps,
  settings,
  onCoinsCollected,
  onGemsCollected,
  onDistanceUpdated,
  onScoreUpdated,
  onShieldDestroyed,
  onHoverboardDestroyed,
  onGameOver,
  difficultyMultiplier
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Core references for the animation loops
  const stateRef = useRef({
    status,
    character,
    activePowerUps,
    difficultyMultiplier,
    score,
    coins,
    gems,
    distance,
    settings,
    
    // Lane configuration
    currentLane: 1, // 0 = Left, 1 = Center, 2 = Right
    targetX: 0, // X position for target lane
    playerX: 0, // current smooth X position
    playerY: 0, // jump Y position
    playerZ: 0, // virtual forward coordinate (for scrolling calculation)
    
    // Jump & Slide kinematics
    isJumping: false,
    jumpVelocity: 0,
    isSliding: false,
    slideTimeLeft: 0,
    
    // General speeds
    baseSpeed: 16.0, // meters per second
    runSpeed: 16.0,
    
    // Track generation
    segmentLength: 30, // meters
    segmentsSpawned: 0,
    maxSegmentsOnScreen: 8,
    
    // Interaction status
    collisionCooldown: 0,
    hasHoverboard: false,
    hasShield: false,
    hasBoost: false,
    hasMagnet: false,
    
    // Keyboard inputs
    touchStartX: 0,
    touchStartY: 0
  });

  // Track state updates in ref to avoid re-triggering ThreeJS contexts
  useEffect(() => {
    stateRef.current.status = status;
    stateRef.current.character = character;
    stateRef.current.activePowerUps = activePowerUps;
    stateRef.current.difficultyMultiplier = difficultyMultiplier;
    stateRef.current.settings = settings;

    // Sync power-up states
    stateRef.current.hasShield = activePowerUps.some(p => p.id === 'shield');
    stateRef.current.hasHoverboard = activePowerUps.some(p => p.id === 'hoverboard');
    stateRef.current.hasBoost = activePowerUps.some(p => p.id === 'boost');
    stateRef.current.hasMagnet = activePowerUps.some(p => p.id === 'magnet');
  }, [status, character, activePowerUps, difficultyMultiplier, settings]);

  const [fps, setFps] = useState(60);

  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    // --- SETUP THREE.JS SCENE ---
    const width = containerRef.current.clientWidth || 800;
    const height = containerRef.current.clientHeight || 500;

    const scene = new THREE.Scene();
    
    // Set sky / fog colors based on Theme
    const isNight = settings.dayNightMode === 'night';
    const skyColor = isNight ? 0x0c0b1e : 0x87ceeb;
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.FogExp2(skyColor, 0.015);

    // Camera with perfect perspective view
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 150);
    // position behind and slightly above runner looking down
    camera.position.set(0, 4.5, -6.5);
    camera.lookAt(new THREE.Vector3(0, 1.2, 10));

    // Renderer matching quality settings
    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: settings.graphicsQuality === GraphicsQuality.HIGH,
      alpha: false,
      precision: settings.graphicsQuality === GraphicsQuality.LOW ? 'mediump' : 'highp'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.graphicsQuality === GraphicsQuality.HIGH ? 2 : 1));
    
    // Shadows
    if (settings.graphicsQuality === GraphicsQuality.HIGH) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } else {
      renderer.shadowMap.enabled = false;
    }

    // --- LIGHTS ---
    const ambientLight = new THREE.AmbientLight(isNight ? 0x333355 : 0xffffff, isNight ? 0.3 : 0.6);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(isNight ? 0x99ccff : 0xfffaed, isNight ? 0.4 : 1.2);
    sunLight.position.set(5, 20, 10);
    if (settings.graphicsQuality === GraphicsQuality.HIGH) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      sunLight.shadow.camera.near = 0.5;
      sunLight.shadow.camera.far = 40;
      sunLight.shadow.camera.left = -10;
      sunLight.shadow.camera.right = 10;
      sunLight.shadow.camera.top = 10;
      sunLight.shadow.camera.bottom = -10;
    }
    scene.add(sunLight);

    // Neon headlights/decorations for futuristic Night Mode
    const neonPurple = new THREE.DirectionalLight(0xbf15ff, isNight ? 0.7 : 0.1);
    neonPurple.position.set(-10, 5, -5);
    scene.add(neonPurple);

    // --- GAME GROUPS ---
    const trackGroup = new THREE.Group();
    scene.add(trackGroup);

    const obstacleGroup = new THREE.Group();
    scene.add(obstacleGroup);

    const coinGroup = new THREE.Group();
    scene.add(coinGroup);

    const particleGroup = new THREE.Group();
    scene.add(particleGroup);

    // --- PLAYER CREATION (LOW POLY RIGGED CHARACTER) ---
    // Custom geometric player representation to enable cute modular running animation without heavy 3D assets
    const playerGroup = new THREE.Group();
    playerGroup.position.set(0, 0, 0);
    scene.add(playerGroup);

    // Create custom materials based on character specs
    const runnerColor = parseInt(character.color.replace('#', '0x'));
    const accentVal = parseInt(character.accentColor.replace('#', '0x'));

    const bodyMat = new THREE.MeshStandardMaterial({
      color: runnerColor,
      roughness: 0.3,
      metalness: 0.5
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: accentVal,
      emissive: isNight ? accentVal : 0x000000,
      emissiveIntensity: 0.6
    });

    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x00ffff,
      emissive: 0x00ffff,
      emissiveIntensity: 1.2
    });

    const metallicMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      metalness: 0.9,
      roughness: 0.1
    });

    // Player torso
    const torsoGeom = new THREE.BoxGeometry(0.5, 0.7, 0.35);
    const torsoMesh = new THREE.Mesh(torsoGeom, bodyMat);
    torsoMesh.position.y = 0.95;
    if (settings.graphicsQuality === GraphicsQuality.HIGH) torsoMesh.castShadow = true;
    playerGroup.add(torsoMesh);

    // Player face / head
    const headGeom = new THREE.SphereGeometry(0.24, 16, 16);
    const headMesh = new THREE.Mesh(headGeom, bodyMat);
    headMesh.position.set(0, 1.4, 0);
    if (settings.graphicsQuality === GraphicsQuality.HIGH) headMesh.castShadow = true;
    playerGroup.add(headMesh);

    // Glowing faceplate eyes
    const eyeGeom = new THREE.BoxGeometry(0.34, 0.08, 0.1);
    const eyeMesh = new THREE.Mesh(eyeGeom, eyeMat);
    eyeMesh.position.set(0, 1.42, 0.18);
    playerGroup.add(eyeMesh);

    // Jetpack thrusters on the back
    const jetpackGroup = new THREE.Group();
    jetpackGroup.position.set(0, 0.95, -0.22);
    
    const boosterGeom = new THREE.CylinderGeometry(0.08, 0.08, 0.45, 8);
    const leftBooster = new THREE.Mesh(boosterGeom, metallicMat);
    leftBooster.position.x = -0.16;
    leftBooster.rotation.x = -Math.PI / 12;
    const rightBooster = leftBooster.clone();
    rightBooster.position.x = 0.16;
    
    jetpackGroup.add(leftBooster);
    jetpackGroup.add(rightBooster);
    playerGroup.add(jetpackGroup);
    jetpackGroup.visible = false; // visible only when speed boost is on

    // Hoverboard platform deck
    const boardGeom = new THREE.BoxGeometry(0.65, 0.06, 1.4);
    const boardMesh = new THREE.Mesh(boardGeom, trimMat);
    boardMesh.position.set(0, 0.03, 0);
    playerGroup.add(boardMesh);
    boardMesh.visible = false; // visible only when hoverboard is active

    // Shield protective orb (semi-transparent sphere)
    const shieldGeom = new THREE.SphereGeometry(1.3, 24, 24);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.28,
      wireframe: true
    });
    const shieldMesh = new THREE.Mesh(shieldGeom, shieldMat);
    shieldMesh.position.set(0, 1.0, 0);
    playerGroup.add(shieldMesh);
    shieldMesh.visible = false;

    // Rig limbs for animations
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
    const limbGeom = new THREE.BoxGeometry(0.12, 0.38, 0.12);

    // Left Arm
    const leftArm = new THREE.Mesh(limbGeom, limbMat);
    leftArm.position.set(-0.35, 0.95, 0);
    playerGroup.add(leftArm);

    // Right Arm
    const rightArm = new THREE.Mesh(limbGeom, limbMat);
    rightArm.position.set(0.35, 0.95, 0);
    playerGroup.add(rightArm);

    // Left Leg
    const leftLeg = new THREE.Mesh(limbGeom, limbMat);
    leftLeg.position.set(-0.16, 0.38, 0);
    playerGroup.add(leftLeg);

    // Right Leg
    const rightLeg = new THREE.Mesh(limbGeom, limbMat);
    rightLeg.position.set(0.16, 0.38, 0);
    playerGroup.add(rightLeg);


    // --- PROCEDURAL ENGINE CHUNKS ---
    // Track specs
    const laneXCoordinates = [-2.8, 0, 2.8]; // Left, center, right lines
    const activeSegments: { z: number; meshes: THREE.Object3D[] }[] = [];

    // Factory material cache for tracks
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3d2314, roughness: 0.9 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.2 });
    
    // Buildings materials
    const buildingColors = [0x5f6e72, 0x484c4e, 0x3d4142, 0x8a9597, 0x212a31, 0x2e3944];
    const buildingMaterials = buildingColors.map(col => new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.7,
      metalness: 0.2
    }));

    const windowMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffe066,
      emissiveIntensity: isNight ? 1.0 : 0.1
    });

    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e5c1e, roughness: 0.9 });
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });

    // Track generation helper
    const spawnTrackSegment = (distanceOffset: number) => {
      const segmentMeshes: THREE.Object3D[] = [];

      // 1. Roadbed / Ballast ground (encompassing all 3 lanes)
      const bedGeom = new THREE.PlaneGeometry(10, stateRef.current.segmentLength);
      const bedMat = new THREE.MeshStandardMaterial({
        color: isNight ? 0x111116 : 0x2a2c30,
        roughness: 0.95
      });
      const bedMesh = new THREE.Mesh(bedGeom, bedMat);
      bedMesh.rotation.x = -Math.PI / 2;
      bedMesh.position.set(0, 0, distanceOffset + stateRef.current.segmentLength / 2);
      if (settings.graphicsQuality === GraphicsQuality.HIGH) bedMesh.receiveShadow = true;
      trackGroup.add(bedMesh);
      segmentMeshes.push(bedMesh);

      // Sidewalks on left and right borders of the track roadbed
      const sidewalkGeom = new THREE.BoxGeometry(4, 0.2, stateRef.current.segmentLength);
      const walkMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.8 });
      
      const leftWalk = new THREE.Mesh(sidewalkGeom, walkMat);
      leftWalk.position.set(-7, 0.1, distanceOffset + stateRef.current.segmentLength / 2);
      if (settings.graphicsQuality === GraphicsQuality.HIGH) leftWalk.receiveShadow = true;
      trackGroup.add(leftWalk);
      segmentMeshes.push(leftWalk);

      const rightWalk = leftWalk.clone();
      rightWalk.position.x = 7;
      trackGroup.add(rightWalk);
      segmentMeshes.push(rightWalk);

      // Rails and sleepers (wood ties) for the 3 lanes
      laneXCoordinates.forEach((laneX) => {
        // Wooden ties laid out longitudinally along the 30m segment
        const tieGeom = new THREE.BoxGeometry(1.6, 0.08, 0.22);
        const tieSpacing = 1.5; // meters
        for (let offset = 0; offset < stateRef.current.segmentLength; offset += tieSpacing) {
          const tieMesh = new THREE.Mesh(tieGeom, woodMat);
          tieMesh.position.set(laneX, 0.04, distanceOffset + offset);
          trackGroup.add(tieMesh);
          segmentMeshes.push(tieMesh);
        }

        // Two steel rails
        const railGeom = new THREE.BoxGeometry(0.06, 0.12, stateRef.current.segmentLength);
        
        const leftRail = new THREE.Mesh(railGeom, railMat);
        leftRail.position.set(laneX - 0.55, 0.1, distanceOffset + stateRef.current.segmentLength / 2);
        trackGroup.add(leftRail);
        segmentMeshes.push(leftRail);

        const rightRail = leftRail.clone();
        rightRail.position.x = laneX + 0.55;
        trackGroup.add(rightRail);
        segmentMeshes.push(rightRail);
      });

      // 2. City Scenery - Spawn decorative buildings or trees on borders
      const decorationDensity = 5; // how many buildings/trees along the 30m block
      const step = stateRef.current.segmentLength / decorationDensity;

      for (let i = 0; i < decorationDensity; i++) {
        const localZ = distanceOffset + i * step + Math.random() * (step * 0.4);
        
        // Spawn on Left side
        const spawnLeftBuilding = Math.random() > 0.4;
        if (spawnLeftBuilding) {
          // Building X configuration
          const bW = 3 + Math.random() * 2;
          const bH = 10 + Math.random() * 15;
          const bD = 4 + Math.random() * 3;
          const bGeom = new THREE.BoxGeometry(bW, bH, bD);
          const bMat = buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];
          const bMesh = new THREE.Mesh(bGeom, bMat);
          
          bMesh.position.set(-10 - bW/2, bH/2, localZ);
          if (settings.graphicsQuality === GraphicsQuality.HIGH) {
            bMesh.castShadow = true;
            bMesh.receiveShadow = true;
          }
          trackGroup.add(bMesh);
          segmentMeshes.push(bMesh);

          // Add glowing window squares on face of building
          if (settings.graphicsQuality !== GraphicsQuality.LOW) {
            const winRows = Math.floor(bH / 1.8);
            const winCols = Math.floor(bW / 1.2);
            if (winRows > 1 && winCols > 0) {
              const winGeom = new THREE.BoxGeometry(0.12, 0.25, 0.25);
              const winInst = new THREE.Mesh(winGeom, windowMat);
              // Face-side X window attachment
              for (let r = 0; r < winRows; r += 2) {
                for (let c = 0; c < winCols; c++) {
                  if (Math.random() > 0.4) { // keep windows organic
                    const singleWindow = winInst.clone();
                    singleWindow.position.set(
                      -10 + 0.05, 
                      2 + r * 1.5, 
                      localZ - bD/2 + 0.8 + c * 1.1
                    );
                    trackGroup.add(singleWindow);
                    segmentMeshes.push(singleWindow);
                  }
                }
              }
            }
          }
        } else {
          // Spawn Green Urban Pine Tree instead
          const trunkGeom = new THREE.CylinderGeometry(0.15, 0.15, 1.5, 6);
          const trunk = new THREE.Mesh(trunkGeom, treeTrunkMat);
          trunk.position.set(-8.5, 0.75, localZ);
          
          const foliageGeom = new THREE.ConeGeometry(1.0, 3.0, 6);
          const foliage = new THREE.Mesh(foliageGeom, treeLeafMat);
          foliage.position.set(-8.5, 2.5, localZ);

          if (settings.graphicsQuality === GraphicsQuality.HIGH) {
            trunk.castShadow = true;
            foliage.castShadow = true;
          }
          trackGroup.add(trunk);
          trackGroup.add(foliage);
          segmentMeshes.push(trunk, foliage);
        }

        // Spawn on Right side
        const spawnRightBuilding = Math.random() > 0.4;
        if (spawnRightBuilding) {
          const bW = 3 + Math.random() * 2;
          const bH = 10 + Math.random() * 15;
          const bD = 4 + Math.random() * 3;
          const bGeom = new THREE.BoxGeometry(bW, bH, bD);
          const bMat = buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];
          const bMesh = new THREE.Mesh(bGeom, bMat);
          
          bMesh.position.set(10 + bW/2, bH/2, localZ);
          if (settings.graphicsQuality === GraphicsQuality.HIGH) {
            bMesh.castShadow = true;
            bMesh.receiveShadow = true;
          }
          trackGroup.add(bMesh);
          segmentMeshes.push(bMesh);
        } else {
          // Span right tree
          const trunkGeom = new THREE.CylinderGeometry(0.15, 0.15, 1.5, 6);
          const trunk = new THREE.Mesh(trunkGeom, treeTrunkMat);
          trunk.position.set(8.5, 0.75, localZ);
          
          const foliageGeom = new THREE.ConeGeometry(1.0, 3.0, 6);
          const foliage = new THREE.Mesh(foliageGeom, treeLeafMat);
          foliage.position.set(8.5, 2.5, localZ);

          if (settings.graphicsQuality === GraphicsQuality.HIGH) {
            trunk.castShadow = true;
            foliage.castShadow = true;
          }
          trackGroup.add(trunk);
          trackGroup.add(foliage);
          segmentMeshes.push(trunk, foliage);
        }
      }

      // 3. Spawning Obstacles & Items (ONLY for segments generated ahead, not initial start buffer segment-X)
      if (stateRef.current.segmentsSpawned > 1) {
        generateObstaclesAndCollectiblesForSegment(distanceOffset, segmentMeshes);
      }

      activeSegments.push({ z: distanceOffset, meshes: segmentMeshes });
      stateRef.current.segmentsSpawned++;
    };


    // Obstacle Obstacle Spawning Logic
    const generateObstaclesAndCollectiblesForSegment = (zStart: number, segmentMeshes: THREE.Object3D[]) => {
      // Choose layout patterns: Left, Center, Right obstacles
      // Subway Surfers has standard barricades, hurdles, moving trains, and coins arching high
      
      const segmentRunLength = stateRef.current.segmentLength;
      
      // Let's seed spawning coordinates at 10m intervals
      const spawnTicks = [10, 20];
      
      spawnTicks.forEach((tickDist) => {
        const itemZ = zStart + tickDist;
        
        // Randomly pick what blocks what lanes
        // 0 = Left, 1 = Center, 2 = Right
        const primaryLaneBlocked = Math.floor(Math.random() * 3);
        const secondaryLaneChance = Math.random();
        
        // Generate an obstacle inside the selected layout lane
        const speedMultiplier = stateRef.current.difficultyMultiplier;
        const obstacleChance = Math.random();
        
        let spawnedObstacle = false;

        // Obstacle type builder
        const createBarrier = (lane: number, isHigh: boolean) => {
          const laneX = laneXCoordinates[lane];
          const barrierGroup = new THREE.Group();
          barrierGroup.position.set(laneX, 0, itemZ);
          
          if (isHigh) {
            // High Wall barricade -> Must Jump or switch lanes
            const wallGeom = new THREE.BoxGeometry(1.6, 2.0, 0.5);
            // Red and white warning tiles
            const wallMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.6 });
            const wall = new THREE.Mesh(wallGeom, wallMat);
            wall.position.y = 1.0;
            barrierGroup.add(wall);
            
            // Stripe decals
            const stripeGeom = new THREE.BoxGeometry(1.7, 0.25, 0.52);
            const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffe200 });
            const stripe1 = new THREE.Mesh(stripeGeom, stripeMat);
            stripe1.position.y = 1.35;
            const stripe2 = stripe1.clone();
            stripe2.position.y = 0.65;
            barrierGroup.add(stripe1, stripe2);

            if (settings.graphicsQuality === GraphicsQuality.HIGH) wall.castShadow = true;
            (barrierGroup as any).customObstacleType = 'wall';
          } else {
            // Low hurdle bar -> Must Slide / Roll UNDER, or switch lanes
            // We make a horizontal bar at Y=1.2, but empty underneath at ground Y=0
            const legGeom = new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8);
            const metalPlated = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.6 });
            
            const leftLeg = new THREE.Mesh(legGeom, metalPlated);
            leftLeg.position.set(-0.7, 0.7, 0);
            
            const rightLeg = leftLeg.clone();
            rightLeg.position.x = 0.7;

            const crossbarGeom = new THREE.BoxGeometry(1.6, 0.25, 0.18);
            const cautionMat = new THREE.MeshStandardMaterial({ color: 0xcc9900, roughness: 0.3 });
            const crossbar = new THREE.Mesh(crossbarGeom, cautionMat);
            crossbar.position.set(0, 1.25, 0);

            barrierGroup.add(leftLeg, rightLeg, crossbar);
            (barrierGroup as any).customObstacleType = 'hurdle';
          }

          barrierGroup.userData = { 
            lane, 
            type: (barrierGroup as any).customObstacleType, 
            z: itemZ, 
            zSize: 0.6,
            height: isHigh ? 2.0 : 1.4,
            minHeight: isHigh ? 0.0 : 0.8 // player can pass hurdle if sliding (height < 0.6)
          };

          obstacleGroup.add(barrierGroup);
          segmentMeshes.push(barrierGroup);
        };

        const createTrain = (lane: number) => {
          const laneX = laneXCoordinates[lane];
          const trainGroup = new THREE.Group();
          
          // Subway Surfer trains are huge long metallic tube coaches with window screens & wheels
          const isMoving = Math.random() < 0.45 + (speedMultiplier * 0.05);
          const tLength = 14; 
          const tHeight = 2.45;
          const trainGeom = new THREE.BoxGeometry(1.8, tHeight, tLength);
          
          const coachColor = Math.random() > 0.5 ? 0x0044cc : 0xcc2222; // Blue or red rapid train
          const coachMat = new THREE.MeshStandardMaterial({
            color: coachColor,
            roughness: 0.1,
            metalness: 0.8
          });
          const coach = new THREE.Mesh(trainGeom, coachMat);
          coach.position.y = tHeight / 2 + 0.1;
          trainGroup.add(coach);

          // Headlight lanterns glowing in the front
          const lightGeom = new THREE.SphereGeometry(0.18, 12, 12);
          const yellowGlow = new THREE.MeshBasicMaterial({ color: 0xfffa65 });
          
          const leftLight = new THREE.Mesh(lightGeom, yellowGlow);
          leftLight.position.set(-0.54, 1.9, -tLength / 2 - 0.02);
          const rightLight = leftLight.clone();
          rightLight.position.x = 0.54;
          
          trainGroup.add(leftLight, rightLight);

          // Steel grill windshield
          const windGeom = new THREE.BoxGeometry(1.4, 0.6, 0.1);
          const blackGlass = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.9 });
          const windshield = new THREE.Mesh(windGeom, blackGlass);
          windshield.position.set(0, 1.7, -tLength / 2 - 0.01);
          trainGroup.add(windshield);

          // Top running roof surface! Players can jump onto this coach and run down its top flat deck
          const roofGeom = new THREE.BoxGeometry(1.6, 0.08, tLength - 0.5);
          const plateMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.7, roughness: 0.6 });
          const plate = new THREE.Mesh(roofGeom, plateMat);
          plate.position.set(0, tHeight + 0.12, 0);
          trainGroup.add(plate);

          trainGroup.position.set(laneX, 0, itemZ + tLength / 2);

          // Store properties for running gameplay checks
          trainGroup.userData = {
            lane,
            type: 'train',
            isMoving,
            movementSpeed: isMoving ? -(10.0 + speedMultiplier * 4.0) : 0, // rolls towards player
            zStart: itemZ,
            zEnd: itemZ + tLength,
            zSize: tLength,
            height: tHeight + 0.2,
            hasRoofRun: true
          };

          if (settings.graphicsQuality === GraphicsQuality.HIGH) coach.castShadow = true;

          obstacleGroup.add(trainGroup);
          segmentMeshes.push(trainGroup);
        };

        // --- SPAWN ACTUATION ---
        if (obstacleChance < 0.38) {
          // Spawn low hurdle
          createBarrier(primaryLaneBlocked, false);
          spawnedObstacle = true;
        } else if (obstacleChance < 0.66) {
          // Spawn high wall block
          createBarrier(primaryLaneBlocked, true);
          spawnedObstacle = true;
        } else if (obstacleChance < 0.88) {
          // Spawn moving/stationary locomotive train
          createTrain(primaryLaneBlocked);
          spawnedObstacle = true;
        }

        // Secondary Lane Blocking for extra challenge
        if (secondaryLaneChance < 0.35 + (speedMultiplier * 0.1) && spawnedObstacle) {
          const alternateLane = (primaryLaneBlocked + 1) % 3;
          const secondaryObstacleChance = Math.random();
          if (secondaryObstacleChance < 0.5) {
            createBarrier(alternateLane, false);
          } else {
            createBarrier(alternateLane, true);
          }
        }

        // 4. COLLECTIBLES SPAWNING (Coins, Gems, and Powerups)
        // Spawn paths of floating coordinates
        const itemLane = Math.floor(Math.random() * 3);
        const spawnCoinsArc = Math.random() > 0.15;
        
        if (spawnCoinsArc) {
          const laneX = laneXCoordinates[itemLane];
          // Spawn a chain of 3 golden coins floating in an arc
          // Y heights: center coin is higher, flanking coins are lower
          const goldColor = 0xffd700;
          const coinGeom = new THREE.CylinderGeometry(0.24, 0.24, 0.05, 12);
          const coinMat = new THREE.MeshStandardMaterial({
            color: goldColor,
            metalness: 0.9,
            roughness: 0.1,
            emissive: 0x3a3000
          });

          const gemMat = new THREE.MeshStandardMaterial({
            color: 0x00ffcc,
            metalness: 0.9,
            roughness: 0.1,
            emissive: 0x002e21
          });

          // Draw double coins or single gem or golden coins
          const isGem = Math.random() > 0.92;
          const isPowerUp = Math.random() > 0.95;

          if (isPowerUp) {
            // PowerUp spawns inside a translucent spinning cube
            const powerUpIds = ['magnet', 'double', 'shield', 'boost', 'hoverboard'];
            const chosenId = powerUpIds[Math.floor(Math.random() * powerUpIds.length)];
            
            // Glowing neon color representing the pickup
            let powerColor = 0xff00ff;
            if (chosenId === 'magnet') powerColor = 0xff3333; // red
            else if (chosenId === 'double') powerColor = 0xffd700; // gold
            else if (chosenId === 'shield') powerColor = 0x33ffff; // cyan
            else if (chosenId === 'boost') powerColor = 0xff7700; // orange
            else if (chosenId === 'hoverboard') powerColor = 0x33ff33; // bright green

            const powerBoxGeom = new THREE.BoxGeometry(0.5, 0.5, 0.5);
            const powerBoxMat = new THREE.MeshStandardMaterial({
              color: powerColor,
              transparent: true,
              opacity: 0.85,
              emissive: powerColor,
              emissiveIntensity: 0.7
            });
            const pBox = new THREE.Mesh(powerBoxGeom, powerBoxMat);
            pBox.position.set(laneX, 0.75, itemZ + 5);
            pBox.userData = { type: 'powerup', id: chosenId, collected: false };
            
            coinGroup.add(pBox);
            segmentMeshes.push(pBox);
          } else if (isGem) {
            // Gems are highly valuable diamonds standing at Y = 1.25
            const gemGeom = new THREE.OctahedronGeometry(0.24);
            const gemMesh = new THREE.Mesh(gemGeom, gemMat);
            gemMesh.position.set(laneX, 1.25, itemZ + 4);
            gemMesh.userData = { type: 'gem', collected: false };
            
            coinGroup.add(gemMesh);
            segmentMeshes.push(gemMesh);
          } else {
            // Coins chain
            for (let idx = 0; idx < 3; idx++) {
              const localZ = itemZ + idx * 2.2;
              // Arc heights: center is 1.6, flanks are 0.65
              let localY = 0.65;
              if (idx === 1) localY = 1.35;

              const cMesh = new THREE.Mesh(coinGeom, coinMat);
              cMesh.rotation.x = Math.PI / 2; // face forward
              cMesh.position.set(laneX, localY, localZ);
              cMesh.userData = { type: 'coin', collected: false };
              
              coinGroup.add(cMesh);
              segmentMeshes.push(cMesh);
            }
          }
        }
      });
    };


    // Initialize starting blocks: let's build 6 segments upfront so the player spawns on a continuous track
    for (let offset = 0; offset < 6; offset++) {
      spawnTrackSegment(offset * stateRef.current.segmentLength);
    }


    // --- TOUCH & SWIPE SYSTEM ---
    const handleTouchStart = (e: TouchEvent) => {
      const firstTouch = e.touches[0];
      stateRef.current.touchStartX = firstTouch.clientX;
      stateRef.current.touchStartY = firstTouch.clientY;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!stateRef.current.touchStartX || !stateRef.current.touchStartY) return;

      const diffX = e.changedTouches[0].clientX - stateRef.current.touchStartX;
      const diffY = e.changedTouches[0].clientY - stateRef.current.touchStartY;

      const threshold = 35; // swipe sensitivity threshold

      if (Math.abs(diffX) > Math.abs(diffY)) {
        // Horizontal Swipe: Lanes movement
        if (Math.abs(diffX) > threshold) {
          if (diffX > 0) {
            triggerLaneChange(1); // Swipe Right
          } else {
            triggerLaneChange(-1); // Swipe Left
          }
        }
      } else {
        // Vertical Swipe: Jump or roll slide
        if (Math.abs(diffY) > threshold) {
          if (diffY < 0) {
            triggerJump(); // Swipe Up
          } else {
            triggerSlide(); // Swipe Down
          }
        }
      }

      stateRef.current.touchStartX = 0;
      stateRef.current.touchStartY = 0;
    };


    // --- TRIGGER FUNCTIONS ---
    const triggerLaneChange = (direction: number) => {
      if (stateRef.current.status !== 'running') return;
      
      const newLane = Math.min(Math.max(stateRef.current.currentLane + direction, 0), 2);
      if (newLane !== stateRef.current.currentLane) {
        stateRef.current.currentLane = newLane;
        stateRef.current.targetX = laneXCoordinates[newLane];
        audioSystem.playClick();
      }
    };

    const triggerJump = () => {
      if (stateRef.current.status !== 'running') return;
      if (stateRef.current.isJumping) return;

      stateRef.current.isJumping = true;
      // Calculate jump factor boost depending on Character level perks
      const perkBoost = 1.0 + stateRef.current.character.stats.jumpHeight;
      stateRef.current.jumpVelocity = 11.2 * perkBoost; // boost jump physics
      
      stateRef.current.isSliding = false; // abort slide if jump is pressed
      stateRef.current.slideTimeLeft = 0;
      
      audioSystem.playJump();
      window.dispatchEvent(new CustomEvent('gesture_jump'));
    };

    const triggerSlide = () => {
      if (stateRef.current.status !== 'running') return;
      
      stateRef.current.isSliding = true;
      stateRef.current.slideTimeLeft = 0.58; // seconds sliding duration
      
      if (stateRef.current.isJumping) {
        // Fast drop: quickly dive back to ground plane (important pro-player technique)
        stateRef.current.jumpVelocity = -8.0; 
      }
      
      audioSystem.playSlide();
      window.dispatchEvent(new CustomEvent('gesture_slide'));
    };

    // --- KEYBOARD LISTENER ---
    const handleKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.status !== 'running') return;

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          triggerLaneChange(-1);
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          triggerLaneChange(1);
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
        case ' ': // spacebar jump
          triggerJump();
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          triggerSlide();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const canvasEl = canvasRef.current;
    canvasEl.addEventListener('touchstart', handleTouchStart);
    canvasEl.addEventListener('touchend', handleTouchEnd);


    // --- RENDERING ANIMATION LOOP ---
    let animationFrameId: number;
    let lastTime = performance.now();
    let frameCount = 0;
    let lastFpsUpdateTime = lastTime;

    const gameLoop = (timeNow: number) => {
      animationFrameId = requestAnimationFrame(gameLoop);

      let delta = (timeNow - lastTime) / 1000;
      
      // Caps extremely long pauses to prevent teleport issues
      if (delta > 0.1) delta = 0.1; 
      lastTime = timeNow;

      // FPS tracking and display gauge updates
      frameCount++;
      if (timeNow - lastFpsUpdateTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (timeNow - lastFpsUpdateTime)));
        frameCount = 0;
        lastFpsUpdateTime = timeNow;
      }

      const activeStatus = stateRef.current.status;

      if (activeStatus === 'running') {
        // Sync custom volume levels on audio dynamically
        audioSystem.setVolumes(stateRef.current.settings.musicVolume, stateRef.current.settings.sfxVolume);

        const currentSpeedMult = stateRef.current.difficultyMultiplier;
        const speedBonus = 1.0 + (stateRef.current.character.stats.speedBoost / 100);
        
        // Boost multiplier if booster jetpack is currently running
        const boostMultiplier = stateRef.current.hasBoost ? 2.5 : 1.0;
        
        stateRef.current.runSpeed = stateRef.current.baseSpeed * currentSpeedMult * speedBonus * boostMultiplier;

        // Scale distance forward Z based on calculated velocity
        const deltaMetres = stateRef.current.runSpeed * delta;
        stateRef.current.playerZ += deltaMetres;

        // Stagger distance increments to React UI
        onDistanceUpdated(Math.floor(stateRef.current.playerZ / 2));

        // Increment Running score over distance automatically
        const extraPointsMultiplier = stateRef.current.hasBoost ? 4 : 1;
        const currentScoreGain = deltaMetres * 5 * extraPointsMultiplier;
        onScoreUpdated(Math.floor(stateRef.current.score + currentScoreGain));

        // Decrement obstacle cd timers
        if (stateRef.current.collisionCooldown > 0) {
          stateRef.current.collisionCooldown -= delta;
        }

        // --- INTERACTIVE MECHANICS: PHYSICS IN LANE CHANGES ---
        stateRef.current.playerX = THREE.MathUtils.lerp(
          stateRef.current.playerX,
          stateRef.current.targetX,
          20.0 * delta // speedy horizontal interpolation
        );

        // --- JUMP MECHANICS ---
        let groundHeight = 0;

        // Check top of train running height (if current lane matches train position)
        obstacleGroup.children.forEach((trainObj) => {
          if (trainObj.userData && trainObj.userData.type === 'train') {
            const tzStart = trainObj.userData.zStart;
            const tzEnd = trainObj.userData.zEnd;
            const currentObjZ = trainObj.position.z;
            
            // Check boundaries
            const zMin = currentObjZ - trainObj.userData.zSize / 2;
            const zMax = currentObjZ + trainObj.userData.zSize / 2;
            
            if (
              trainObj.userData.lane === stateRef.current.currentLane &&
              stateRef.current.playerZ >= zMin &&
              stateRef.current.playerZ <= zMax
            ) {
              // Player can run atop the train if they are near or above its height
              if (stateRef.current.playerY >= trainObj.userData.height - 0.45 || stateRef.current.isJumping) {
                groundHeight = trainObj.userData.height;
              }
            }
          }
        });

        if (stateRef.current.isJumping) {
          stateRef.current.playerY += stateRef.current.jumpVelocity * delta;
          // Apply gravity downscale
          stateRef.current.jumpVelocity -= 26.5 * delta;

          if (stateRef.current.playerY <= groundHeight) {
            stateRef.current.playerY = groundHeight;
            stateRef.current.isJumping = false;
            stateRef.current.jumpVelocity = 0;
          }
        } else {
          // If falling off the train roof or staying flat
          if (stateRef.current.playerY > groundHeight) {
            // gravity pull
            stateRef.current.playerY -= 12.0 * delta;
            if (stateRef.current.playerY <= groundHeight) {
              stateRef.current.playerY = groundHeight;
            }
          } else {
            stateRef.current.playerY = THREE.MathUtils.lerp(
              stateRef.current.playerY,
              groundHeight,
              12.0 * delta
            );
          }
        }

        // --- SLIDE MECHANICS ---
        if (stateRef.current.isSliding) {
          stateRef.current.slideTimeLeft -= delta;
          if (stateRef.current.slideTimeLeft <= 0) {
            stateRef.current.isSliding = false;
          }
        }

        // Synchronize player position elements within standard webgl mesh coords
        playerGroup.position.x = stateRef.current.playerX;
        playerGroup.position.y = stateRef.current.playerY;

        // --- ANIMATING THE GEOM RIG ---
        const swingTime = timeNow * 0.012 * (stateRef.current.runSpeed / 10);
        
        // Active power-up visibility meshes
        jetpackGroup.visible = stateRef.current.hasBoost;
        boardMesh.visible = stateRef.current.hasHoverboard;
        shieldMesh.visible = stateRef.current.hasShield;

        if (stateRef.current.isJumping) {
          // Compact knees, lean head forward, arms back
          leftArm.rotation.x = Math.PI / 4;
          rightArm.rotation.x = Math.PI / 4;
          leftLeg.rotation.x = -Math.PI / 6;
          rightLeg.rotation.x = -Math.PI / 6;
          torsoMesh.rotation.x = -Math.PI / 10;
        } else if (stateRef.current.isSliding) {
          // Slide flat: legs forward, arms close, lower body Mesh Y
          leftArm.rotation.x = -Math.PI / 2;
          rightArm.rotation.x = -Math.PI / 2;
          leftLeg.rotation.x = -Math.PI / 2;
          rightLeg.rotation.x = -Math.PI / 2;
          torsoMesh.position.y = 0.55;
          headMesh.position.y = 1.0;
          eyeMesh.position.y = 1.02;
          torsoMesh.rotation.x = -Math.PI / 3;
        } else {
          // Regular run cycles: swing legs and arms opposingly!
          torsoMesh.position.y = 0.95;
          headMesh.position.y = 1.4;
          eyeMesh.position.y = 1.42;
          torsoMesh.rotation.x = -Math.PI / 18; // lean slightly into the wind

          leftArm.rotation.x = Math.sin(swingTime) * 0.85;
          rightArm.rotation.x = -Math.sin(swingTime) * 0.85;
          
          leftLeg.rotation.x = -Math.sin(swingTime) * 1.0;
          rightLeg.rotation.x = Math.sin(swingTime) * 1.0;
        }

        // --- ROTATE COINS & FLOAT ITEMS ---
        coinGroup.children.forEach((coinObj) => {
          coinObj.rotation.z += 2.0 * delta; // spin around cylinders
        });

        // --- SCROLLING TRACK ELEMENTS BACKGROUND ---
        // To avoid coordinate floating drift, scroll elements backwards towards player (Z = 0)
        trackGroup.position.z -= deltaMetres;
        obstacleGroup.position.z -= deltaMetres;
        coinGroup.position.z -= deltaMetres;

        // Moving trains roll forward based on relative velocities
        obstacleGroup.children.forEach((trainObj) => {
          if (trainObj.userData && trainObj.userData.type === 'train' && trainObj.userData.isMoving) {
            // Apply translation speed relative to background frame
            trainObj.position.z += trainObj.userData.movementSpeed * delta;
          }
        });

        // Spawn new endless track ahead as current segment scrolls away
        const totalDistanceMeshed = stateRef.current.segmentsSpawned * stateRef.current.segmentLength;
        const playerVirtualPos = stateRef.current.playerZ;
        
        if (totalDistanceMeshed - playerVirtualPos < 120) {
          spawnTrackSegment(totalDistanceMeshed);
        }

        // --- CLEAN UP OLD BACKGROUND SECUMENTS IN STAGE QUEUE ---
        if (activeSegments.length > 0) {
          const tail = activeSegments[0];
          // If the absolute physical boundary is far behind player camera view (-15 units behind)
          const physicalZ = tail.z + trackGroup.position.z;
          if (physicalZ < -25) {
            // Clean meshes out of memory
            tail.meshes.forEach((mesh) => {
              if (mesh.parent) mesh.parent.remove(mesh);
            });
            activeSegments.shift();
          }
        }

        // --- COLLISION TRIGGER HOOKS ---
        const playerZPos = stateRef.current.playerZ;
        const playerLane = stateRef.current.currentLane;

        // 1. Check coin magnet draw paths
        coinGroup.children.forEach((coinObj) => {
          if (coinObj.userData && !coinObj.userData.collected) {
            // Determine coordinate in global world frame
            // Global item Z = initial position + group scrolling offset
            const coinGlobalZ = coinObj.position.z + coinGroup.position.z;
            const coinGlobalX = coinObj.position.x;
            const coinGlobalY = coinObj.position.y;

            const distToPlayerZ = Math.abs(coinGlobalZ - 0.0); // player is at Z = 0
            
            // Magnet Powerup range logic
            if (stateRef.current.hasMagnet && distToPlayerZ < 10) {
              // Swerve coin towards player position smoothly!
              coinObj.position.x = THREE.MathUtils.lerp(coinObj.position.x, stateRef.current.playerX, 10.0 * delta);
              coinObj.position.y = THREE.MathUtils.lerp(coinObj.position.y, stateRef.current.playerY + 0.8, 10.0 * delta);
              // make it look magnetic
              coinObj.position.z = THREE.MathUtils.lerp(coinObj.position.z, -coinGroup.position.z, 10.0 * delta);
            }

            // Recalculate coordinates for contact bounds
            const finalGlobalZ = coinObj.position.z + coinGroup.position.z;
            const finalGlobalX = coinObj.position.x;
            const finalGlobalY = coinObj.position.y;

            const touchingX = Math.abs(finalGlobalX - stateRef.current.playerX) < 0.65;
            const touchingY = Math.abs(finalGlobalY - (stateRef.current.playerY + 0.85)) < 1.0;
            const touchingZ = Math.abs(finalGlobalZ - 0.0) < 0.85;

            if (touchingX && touchingY && touchingZ) {
              coinObj.userData.collected = true;
              coinObj.visible = false;
              
              if (coinObj.userData.type === 'coin') {
                // If double points active
                const pointsBonus = stateRef.current.hasBoost ? 4 : 1;
                onCoinsCollected(1 * pointsBonus);
                audioSystem.playCoin();
              } else if (coinObj.userData.type === 'gem') {
                onGemsCollected(1);
                audioSystem.playCoin();
              } else if (coinObj.userData.type === 'powerup') {
                // Trigger global powerup pickup triggers in main scene
                audioSystem.playPowerUp(coinObj.userData.id);
                // Dispatch trigger using DOM Event to decouple nicely
                const pEvent = new CustomEvent('powerup_collected', { detail: coinObj.userData.id });
                window.dispatchEvent(pEvent);
              }
            }
          }
        });

        // 2. Obstacles collisions check loop
        obstacleGroup.children.forEach((obsGroup) => {
          if (obsGroup.userData && stateRef.current.collisionCooldown <= 0) {
            const obsGlobalZ = obsGroup.position.z + obstacleGroup.position.z;
            const heightBox = obsGroup.userData.height;
            const matchingLane = obsGroup.userData.lane === playerLane;

            const triggerToleranceZ = obsGroup.userData.type === 'train' ? obsGroup.userData.zSize / 2 + 0.2 : 0.45;

            const isOverlapZ = Math.abs(obsGlobalZ - 0.0) < triggerToleranceZ;

            if (matchingLane && isOverlapZ) {
              // Lane matches and we physically overlap, check height boundaries
              
              let didCrash = false;

              if (obsGroup.userData.type === 'wall') {
                // Solid obstacle -> jumping above is possible if jump height > wall height
                if (stateRef.current.playerY < heightBox - 0.2) {
                  didCrash = true;
                }
              } else if (obsGroup.userData.type === 'hurdle') {
                // Hurdle bar -> pass underneath if sliding, or jump above
                const isPlayerSliding = stateRef.current.isSliding;
                const isPlayerJumpingHigh = stateRef.current.playerY > heightBox - 0.2;
                if (!isPlayerSliding && !isPlayerJumpingHigh) {
                  didCrash = true;
                }
              } else if (obsGroup.userData.type === 'train') {
                // Train front -> crash unless running atop (Y coord >= train roofHeight)
                if (stateRef.current.playerY < heightBox - 0.45) {
                  didCrash = true;
                }
              }

              if (didCrash) {
                // Trigger safety shield or hoverboard buffers first
                if (stateRef.current.hasShield) {
                  stateRef.current.collisionCooldown = 1.6; // temporary immunity
                  onShieldDestroyed();
                  audioSystem.playCrash();
                } else if (stateRef.current.hasHoverboard) {
                  stateRef.current.collisionCooldown = 1.6;
                  onHoverboardDestroyed();
                  audioSystem.playCrash();
                } else if (stateRef.current.hasBoost) {
                  // immune during speed boost, breaks the barricade automatically
                  // no crash
                } else {
                  // Fatal Crash -> GAME OVER
                  audioSystem.playCrash();
                  stateRef.current.status = 'gameover';
                  
                  // Stop the loop and callbacks
                  cancelAnimationFrame(animationFrameId);
                  onGameOver(
                    stateRef.current.score,
                    stateRef.current.coins,
                    stateRef.current.gems,
                    Math.floor(stateRef.current.playerZ / 2)
                  );
                }
              }
            }
          }
        });
      }

      renderer.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(gameLoop);

    // Resize response observer
    const handleResize = () => {
      if (!containerRef.current || !renderer || !camera) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(containerRef.current);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('keydown', handleKeyDown);
      if (canvasEl) {
        canvasEl.removeEventListener('touchstart', handleTouchStart);
        canvasEl.removeEventListener('touchend', handleTouchEnd);
      }
      resizeObserver.disconnect();
      renderer.dispose();
    };
  }, [status, settings.dayNightMode, settings.graphicsQuality]);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-slate-950 overflow-hidden" id="three_game_container">
      <canvas ref={canvasRef} className="w-full h-full block touch-none" id="three_canvas" />
      
      {/* Display floating real-time FPS gauge if enabled */}
      {settings.showFPSId && (
        <div 
          className="absolute top-4 left-4 font-mono text-xs bg-black/60 text-emerald-400 px-2 py-1 rounded border border-emerald-500/30 select-none pointer-events-none"
          id="fps_fps_counter"
        >
          {fps} FPS
        </div>
      )}
    </div>
  );
};
