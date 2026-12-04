
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js';

const canvas = document.getElementById('hero3d');

if (canvas) {
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
        45,
        1,
        0.1,
        100
    );

    camera.position.set(0, 0, 8);

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x9dbaff, 1.5);
    scene.add(ambientLight);

    const purpleLight = new THREE.PointLight(0x8062ff, 35, 15);
    purpleLight.position.set(-3, 3, 4);
    scene.add(purpleLight);

    const blueLight = new THREE.PointLight(0x35baff, 30, 15);
    blueLight.position.set(3, -2, 4);
    scene.add(blueLight);

    // Main holographic sphere
    const coreGeometry = new THREE.IcosahedronGeometry(1.35, 2);

    const coreMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x5140c8,
        metalness: 0.65,
        roughness: 0.22,
        transparent: true,
        opacity: 0.82,
        wireframe: true
    });

    const core = new THREE.Mesh(coreGeometry, coreMaterial);
    scene.add(core);

    // Inner glowing sphere
    const innerGeometry = new THREE.IcosahedronGeometry(0.78, 2);

    const innerMaterial = new THREE.MeshBasicMaterial({
        color: 0x35baff,
        wireframe: true,
        transparent: true,
        opacity: 0.55
    });

    const innerCore = new THREE.Mesh(innerGeometry, innerMaterial);
    scene.add(innerCore);

    // Outer orbital rings
    const rings = [];

    function createRing(radius, color, rotationX, rotationY) {
        const geometry = new THREE.TorusGeometry(radius, 0.009, 12, 150);

        const material = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.8
        });

        const ring = new THREE.Mesh(geometry, material);
        ring.rotation.x = rotationX;
        ring.rotation.y = rotationY;

        scene.add(ring);
        rings.push(ring);

        return ring;
    }

    createRing(1.85, 0x9a7cff, 1.05, 0.2);
    createRing(2.05, 0x35baff, 0.55, 1.0);
    createRing(2.25, 0x8062ff, 1.5, 0.5);

    // Orbiting network nodes
    const nodes = [];
    const nodeGeometry = new THREE.SphereGeometry(0.075, 16, 16);

    const nodeMaterial = new THREE.MeshBasicMaterial({
        color: 0x80dfff
    });

    for (let i = 0; i < 12; i++) {
        const node = new THREE.Mesh(nodeGeometry, nodeMaterial.clone());

        const angle = (i / 12) * Math.PI * 2;
        const radius = 2.45 + (i % 3) * 0.22;

        node.position.set(
            Math.cos(angle) * radius,
            Math.sin(angle) * radius,
            Math.sin(angle * 2) * 0.45
        );

        scene.add(node);
        nodes.push(node);
    }

    // Lines connecting the network nodes
    const linePositions = [];

    for (let i = 0; i < nodes.length; i++) {
        const next = (i + 1) % nodes.length;

        linePositions.push(
            nodes[i].position.x,
            nodes[i].position.y,
            nodes[i].position.z,
            nodes[next].position.x,
            nodes[next].position.y,
            nodes[next].position.z
        );
    }

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(linePositions, 3)
    );

    const lineMaterial = new THREE.LineBasicMaterial({
        color: 0x8062ff,
        transparent: true,
        opacity: 0.48
    });

    const networkLines = new THREE.LineSegments(lineGeometry, lineMaterial);
    scene.add(networkLines);

    // Background particles
    const particleCount = 550;
    const particlePositions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
        particlePositions[i * 3] = (Math.random() - 0.5) * 10;
        particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 8;
        particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }

    const particleGeometry = new THREE.BufferGeometry();

    particleGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(particlePositions, 3)
    );

    const particleMaterial = new THREE.PointsMaterial({
        color: 0x9e91ff,
        size: 0.025,
        transparent: true,
        opacity: 0.8,
        sizeAttenuation: true
    });

    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    // Mouse interaction
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const hero = document.querySelector('.hero');

    hero?.addEventListener('pointermove', (event) => {
        const rect = hero.getBoundingClientRect();

        targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.7;
        targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.5;
    });

    hero?.addEventListener('pointerleave', () => {
        targetX = 0;
        targetY = 0;
    });

    // Responsive canvas
    function resizeScene() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;

        if (!width || !height) return;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();

        renderer.setSize(width, height, false);
    }

    const resizeObserver = new ResizeObserver(resizeScene);
    resizeObserver.observe(canvas);

    resizeScene();

    // Animation loop
    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);

        const elapsed = clock.getElapsedTime();

        mouseX += (targetX - mouseX) * 0.035;
        mouseY += (targetY - mouseY) * 0.035;

        core.rotation.y = elapsed * 0.22 + mouseX;
        core.rotation.x = elapsed * 0.12 + mouseY;

        innerCore.rotation.y = -elapsed * 0.3;
        innerCore.rotation.x = elapsed * 0.18;

        rings.forEach((ring, index) => {
            ring.rotation.z += 0.0015 * (index + 1);
            ring.rotation.x += 0.0007 * (index % 2 === 0 ? 1 : -1);
        });

        nodes.forEach((node, index) => {
            const angle = elapsed * 0.18 + (index / nodes.length) * Math.PI * 2;
            const radius = 2.45 + (index % 3) * 0.22;

            node.position.x = Math.cos(angle) * radius;
            node.position.y = Math.sin(angle) * radius;
            node.position.z = Math.sin(angle * 2) * 0.45;
        });

        particles.rotation.y = elapsed * 0.018;
        particles.rotation.x = Math.sin(elapsed * 0.15) * 0.08;

        scene.rotation.y += (mouseX * 0.12 - scene.rotation.y) * 0.025;
        scene.rotation.x += (mouseY * 0.1 - scene.rotation.x) * 0.025;

        renderer.render(scene, camera);
    }

    animate();

    // Stop observing if the browser page is closed or refreshed.
    window.addEventListener('beforeunload', () => {
        resizeObserver.disconnect();
        renderer.dispose();
        coreGeometry.dispose();
        innerGeometry.dispose();
        particleGeometry.dispose();
    });
}
