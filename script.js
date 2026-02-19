// Shared State / Helper Functions
const STORAGE_KEYS = {
    FRAME: 'selectedFrame',
    COUNT: 'photoCount',
    PHOTOS: 'capturedPhotos'
};

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;

    // Simple router
    if (path.includes('live.html')) {
        initLive();
    } else if (path.includes('preview.html')) {
        initPreview();
    }
});

/* ===========================
   LIVE SHOOTING PAGE LOGIC
   =========================== */
let stream = null;
let photosTaken = [];
let requiredPhotos = 1;

async function initLive() {
    requiredPhotos = parseInt(localStorage.getItem(STORAGE_KEYS.COUNT)) || 1;
    updateStatus(0);

    // Setup Capture Button
    const btn = document.getElementById('captureBtn');
    btn.addEventListener('click', startCaptureSequence);

    // Start Camera
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: "user"
            }
        });
        const video = document.getElementById('webcam');
        video.srcObject = stream;
    } catch (err) {
        console.error("Camera Error:", err);
        alert("Could not access camera. Please allow camera permissions.");
    }
}

async function startCaptureSequence() {
    const btn = document.getElementById('captureBtn');
    btn.style.display = 'none'; // Hide button during sequence

    photosTaken = []; // Reset for new session

    for (let i = 1; i <= requiredPhotos; i++) {
        updateStatus(i - 1, true); // "Get Ready for Photo X!"
        await runCountdown();
        const photo = capturePhoto();
        photosTaken.push(photo);

        // Flash effect
        document.body.style.backgroundColor = '#fff';
        setTimeout(() => document.body.style.backgroundColor = '', 100);

        // Small delay between shots if not the last one
        if (i < requiredPhotos) {
            await new Promise(r => setTimeout(r, 2000));
        }
    }

    // Save and Navigate
    localStorage.setItem(STORAGE_KEYS.PHOTOS, JSON.stringify(photosTaken));

    // Stop camera
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    window.location.href = 'preview.html';
}

function updateStatus(count, preparing = false) {
    const statusEl = document.getElementById('statusMessage');
    const progressText = document.getElementById('progressText');

    if (statusEl && progressText) {
        statusEl.textContent = `Photo ${count} of ${requiredPhotos}`;
        if (preparing) {
            progressText.textContent = `Get Ready for Photo ${count + 1}!`;
        }
    }
}

function runCountdown() {
    return new Promise(resolve => {
        let count = 5;
        const el = document.getElementById('countdown');
        el.textContent = count;
        el.classList.add('active');

        const interval = setInterval(() => {
            count--;
            if (count > 0) {
                el.textContent = count;
            } else {
                clearInterval(interval);
                el.classList.remove('active');
                resolve();
            }
        }, 1000);
    });
}

function capturePhoto() {
    const video = document.getElementById('webcam');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');

    // Check if we need to mirror (since we mirrored CSS)
    // Actually, drawing a video to canvas draws it 'raw'.
    // If we want the stored photo to be mirrored (like the user saw), we need to flip it here.
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    // Use JPEG with 0.7 quality to reduce file size (localStorage limit is ~5MB)
    return canvas.toDataURL('image/jpeg', 0.7);
}

// ... existing code ...

// Save and Navigate
try {
    localStorage.setItem(STORAGE_KEYS.PHOTOS, JSON.stringify(photosTaken));

    // Stop camera
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    window.location.href = 'preview.html';
} catch (e) {
    console.error("Storage Error:", e);
    alert("Storage Full! Photos are too large for this browser. Try '1-Cut' or restart.");
    // Fallback: Try to navigate anyway? Preview won't work though.
}

const photos = JSON.parse(localStorage.getItem(STORAGE_KEYS.PHOTOS) || '[]');

if (!frameSrc || photos.length === 0) {
    alert("No photos found. Redirecting...");
    window.location.href = 'index.html';
    return;
}

// Load Frame First to get dimensions
const frameImg = new Image();
frameImg.src = frameSrc;
frameImg.onload = () => {
    canvas.width = frameImg.width;
    canvas.height = frameImg.height;

    // Strategy: Draw Photos first based on layout, then Frame on top.
    // Since we don't have exact coordinates, allowing 'destination-over' 
    // implies the frame has transparent holes. 
    // We will layout photos in a best-guess grid.

    drawPhotos(ctx, photos, canvas.width, canvas.height, photos.length);

    // Draw Frame on top
    ctx.drawImage(frameImg, 0, 0);
};


function drawPhotos(ctx, photos, w, h, count) {
    // Basic Layout Logic
    // This attempts to fill the area with the photos.
    // Ideally, for a "3-cut", the frame has 3 vertical holes.
    // For "4-cut", 2x2.
    // The photos will be stretched/cropped to fill their assigned cell.

    let cols = 1;
    let rows = 1;

    if (count === 3) { cols = 1; rows = 3; }
    else if (count === 4) { cols = 2; rows = 2; }
    else if (count === 6) { cols = 2; rows = 3; }
    else if (count === 2) { cols = 1; rows = 2; } // Just in case

    const cellW = w / cols;
    const cellH = h / rows;

    photos.forEach((photoData, index) => {
        const r = Math.floor(index / cols);
        const c = index % cols;
        const x = c * cellW;
        const y = r * cellH;

        const img = new Image();
        img.src = photoData;

        // We need to wait for each image to load, but we are inside a sync loop context 
        // triggered by the frame onload.
        // A better way is to load all images promise-based, but for simplicity here 
        // (since DataURIs load instantly mostly), we'll just set it.
        // However, standard img.onload is safer.
        // Let's force synchronous-like drawing for DataURIs or use a promise chain?
        // Actually, with Data URIs, the browser might not render instantly if we just drawImage immediately after setting src.
        // Let's wrapping this in a Promise.all would be better, but let's try direct first.
        // UPDATED: Preload images wrapper.
    });

    // Re-implementing with preloader
    const imagePromises = photos.map(src => {
        return new Promise(resolve => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.src = src;
        });
    });

    Promise.all(imagePromises).then(loadedImages => {
        loadedImages.forEach((img, index) => {
            const r = Math.floor(index / cols);
            const c = index % cols;
            const x = c * cellW;
            const y = r * cellH;

            // Object-fit: cover logic
            // We want to draw the image into (x, y, cellW, cellH) preserving aspect ratio and filling it.
            const imgAspect = img.width / img.height;
            const cellAspect = cellW / cellH;

            let drawW, drawH, drawX, drawY;

            if (imgAspect > cellAspect) {
                // Image is wider than cell
                drawH = cellH;
                drawW = cellH * imgAspect;
                drawY = y;
                drawX = x - (drawW - cellW) / 2; // Center horizontally
            } else {
                // Image is taller than cell
                drawW = cellW;
                drawH = cellW / imgAspect;
                drawX = x;
                drawY = y - (drawH - cellH) / 2; // Center vertically
            }

            ctx.drawImage(img, drawX, drawY, drawW, drawH);
        });

        // RE-DRAW frame on top to ensure it covers edges
        // We need to access the frame image again. 
        // Since we are in the closure of frameImg.onload, we can use frameImg? 
        // Wait, the caller 'initPreview' logic had frameImg.onload.
        // We need to restructure slightly to ensure order.
    });
}

// Redefining initPreview to handle the async loading correctly
initPreview = async function () {
    const canvas = document.getElementById('finalCanvas');
    const ctx = canvas.getContext('2d');

    const frameSrc = localStorage.getItem(STORAGE_KEYS.FRAME);
    const photos = JSON.parse(localStorage.getItem(STORAGE_KEYS.PHOTOS) || '[]');

    if (!frameSrc) return;

    // Load Frame
    const frameImg = await new Promise(resolve => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.src = frameSrc;
    });

    canvas.width = frameImg.width;
    canvas.height = frameImg.height;

    // Load All Photos
    const loadedPhotos = await Promise.all(photos.map(src => {
        return new Promise(resolve => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.src = src;
        });
    }));

    // Determine Grid
    const count = loadedPhotos.length;
    let cols = 1;
    let rows = 1;

    // Heuristics for cut layouts
    if (count === 3) { cols = 1; rows = 3; }
    else if (count === 4) { cols = 2; rows = 2; }
    else if (count === 6) { cols = 2; rows = 3; }

    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;

    // Draw Photos
    loadedPhotos.forEach((img, index) => {
        const r = Math.floor(index / cols);
        const c = index % cols;
        const x = c * cellW;
        const y = r * cellH;

        // Custom "Object-fit: cover" for canvas
        const imgAspect = img.width / img.height;
        const cellAspect = cellW / cellH;
        let renderX, renderY, renderW, renderH;

        if (imgAspect > cellAspect) {
            renderH = cellH;
            renderW = cellH * imgAspect;
            renderX = x + (cellW - renderW) / 2;
            renderY = y;
        } else {
            renderW = cellW;
            renderH = cellW / imgAspect;
            renderX = x;
            renderY = y + (cellH - renderH) / 2;
        }

        ctx.drawImage(img, renderX, renderY, renderW, renderH);
    });

    // Draw Top Frame
    ctx.drawImage(frameImg, 0, 0);

    // Auto-upload to Supabase (Optional: could trigger on button click instead)
    // For now, we'll wait for the user to click "QR Code" or just upload in background
    uploadToSupabase(canvas);
}

/* ===========================
   SUPABASE INTEGRATION
   =========================== */
// TODO: Enter your actual Supabase Anon Key here!
const SUPABASE_URL = 'https://lgwxxrhyvyeitajvagub.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxnd3h4cmh5dnllaXRhanZhZ3ViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE0NjYzNjUsImV4cCI6MjA4NzA0MjM2NX0.lSxOzmTTJnPUAi7K6Sw0abNJrN6c_yKhT8GbGiwLbCg';
let uploadedUrl = null;

async function uploadToSupabase(canvas) {
    if (SUPABASE_KEY === 'INSERT_YOUR_ANON_KEY_HERE') {
        console.warn("Supabase Key not set. Skipping upload.");
        return;
    }

    const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    // Convert canvas to blob
    canvas.toBlob(async (blob) => {
        const fileName = `photo_${Date.now()}.png`;

        // 1. Upload
        const { data, error } = await supabase.storage
            .from('photobooth-images')
            .upload(fileName, blob, {
                contentType: 'image/png'
            });

        if (error) {
            console.error('Upload Error:', error);
            alert('Failed to upload photo: ' + error.message);
            return;
        }

        // 2. Get Public URL
        const { data: urlData } = supabase.storage
            .from('photobooth-images')
            .getPublicUrl(fileName);

        uploadedUrl = urlData.publicUrl;
        console.log('File uploaded:', uploadedUrl);

        // 3. (Optional) Insert into table if tracking is needed
        // await supabase.from('photos').insert({ image_url: uploadedUrl });

    }, 'image/png');
}

// Global functions for buttons
window.showQRCode = function () {
    const modal = document.getElementById('qrModal');
    const qrContainer = document.getElementById('qrContainer');

    modal.classList.add('active');

    if (uploadedUrl) {
        // Use a QR code API
        // Size 200x200
        qrContainer.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(uploadedUrl)}" alt="QR Code" />`;
    } else if (SUPABASE_KEY === 'INSERT_YOUR_ANON_KEY_HERE') {
        qrContainer.innerHTML = `<p style="color:red">Please configure Supabase Key in script.js</p>`;
    } else {
        qrContainer.innerHTML = `<p>Uploading... please wait.</p>`;
        // Retry check shortly
        setTimeout(showQRCode, 1000);
    }
}

window.closeQRCode = function () {
    document.getElementById('qrModal').classList.remove('active');
}

