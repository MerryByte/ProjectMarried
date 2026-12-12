const uploadInput = document.querySelector("#uploadInput");
history.scrollRestoration = "manual";
window.addEventListener("pageshow", () => { const navigation=performance.getEntriesByType("navigation")[0]; if(navigation?.type==="reload" && location.hash) history.replaceState(null,"",`${location.pathname}${location.search}`); window.scrollTo(0, 0); setTimeout(() => window.scrollTo(0, 0), 0); });
const cameraInput = document.querySelector("#cameraInput");
const selection = document.querySelector("#selection");
const selectionCount = document.querySelector("#selectionCount");
const selectionNames = document.querySelector("#selectionNames");
const submitButton = document.querySelector("#submitButton");
const uploadStatus = document.querySelector("#uploadStatus");
const uploadButton = document.querySelector("#uploadButton");
const cameraButton = document.querySelector("#cameraButton");
const floatingCameraButton = document.querySelector("#floatingCameraButton");
const uploadLock = document.querySelector("#uploadLock");
const uploadLockMessage = document.querySelector("#uploadLockMessage");
const uploadGate = document.querySelector("#uploadGate");
const cameraToast = document.querySelector("#cameraToast");
const cameraToastMessage = document.querySelector("#cameraToastMessage");
const cameraToastClose = document.querySelector("#cameraToastClose");
const cameraRecorder = document.querySelector("#cameraRecorder");
const cameraPreview = document.querySelector("#cameraPreview");
const cameraResolution = document.querySelector("#cameraResolution");
const cameraRecorderClose = document.querySelector("#cameraRecorderClose");
const takePhotoButton = document.querySelector("#takePhotoButton");
const recordVideoButton = document.querySelector("#recordVideoButton");
const cameraZoomControl = document.querySelector("#cameraZoomControl");
const cameraZoom = document.querySelector("#cameraZoom");
const cameraZoomValue = document.querySelector("#cameraZoomValue");
const cameraExposureControl = document.querySelector("#cameraExposureControl");
const cameraExposureButton = document.querySelector("#cameraExposureButton");
const cameraExposureValue = document.querySelector("#cameraExposureValue");
const cameraSwitchButton = document.querySelector("#cameraSwitchButton");
const cameraQualityButton = document.querySelector("#cameraQualityButton");
const cameraQualityControl = document.querySelector("#cameraQualityControl");
const cameraQualityButtons = document.querySelectorAll("[data-quality]");
const cameraZoomButtons = document.querySelectorAll("[data-zoom]");
const cameraExposureButtons = document.querySelectorAll("[data-exposure]");
const recordingDuration = document.querySelector("#recordingDuration");
const captureFeedback = document.querySelector("#captureFeedback");
const captureFeedbackText = document.querySelector("#captureFeedbackText");
const captureFeedbackIcon = document.querySelector("#captureFeedbackIcon");
const captureProgress = document.querySelector("#captureProgress");
const captureProgressText = document.querySelector("#captureProgressText");
let selectedFiles = [];
let uploadsUnlocked = false;
let unlockMessage = "Photo sharing is not open yet.";
let toastTimer;
let cameraStream;
let mediaRecorder;
let recordedChunks = [];
let recordingTimer;
let recordingClock;
let recordingStartedAt;
let discardRecording = false;
let pinchStartDistance;
let pinchStartZoom;
let hardwareCameraZoom = false;
let digitalCameraZoom = 1;
let hardwareCameraExposure = false;
let digitalCameraExposure = 0;
let cameraExposureMinimum = -2;
let cameraExposureMaximum = 2;
let cameraFacingMode = "environment";
let cameraMode = "photo";
let cameraVideoBitrate = 5000000;
let cameraQuality = "1080";
let lastCapturedFile;
let captureFeedbackTimer;
const MAX_IMAGE_SIZE = 15 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_FILES_PER_BATCH = 20;
const MAX_UPLOAD_ATTEMPTS = 3;
const RSVP_SESSION_KEY = "weddingRsvpSession";
const CAMERA_NOTICE_KEY = "weddingCameraNoticeDismissed";

uploadButton.addEventListener("click", () => openPicker(uploadInput));
cameraButton.addEventListener("click", () => openHighQualityCamera(true));
floatingCameraButton.addEventListener("click", () => openHighQualityCamera(true));
cameraToastClose.addEventListener("click", () => dismissCameraToast(true));
cameraRecorderClose.addEventListener("click", closeHighQualityCamera);
let lastCameraTap = 0;
takePhotoButton.addEventListener("click", event => { const now=Date.now(); if(now-lastCameraTap<350){ event.preventDefault(); return; } lastCameraTap=now; captureInSelectedMode(); });
takePhotoButton.addEventListener("dblclick", event => { event.preventDefault(); event.stopPropagation(); });
recordVideoButton.addEventListener("click", toggleCameraMode);
cameraZoom.addEventListener("input", applyCameraZoom);
cameraExposureButton.addEventListener("click", () => { cameraQualityControl.hidden = true; cameraExposureControl.hidden = !cameraExposureControl.hidden; });
cameraQualityButton.addEventListener("click", () => { cameraExposureControl.hidden = true; cameraQualityControl.hidden = !cameraQualityControl.hidden; });
cameraQualityButtons.forEach(button => button.addEventListener("click", () => setCameraQuality(button.dataset.quality)));
cameraExposureButtons.forEach(button => button.addEventListener("click", () => setCameraExposure(Number(button.dataset.exposure))));
cameraZoomButtons.forEach(button => button.addEventListener("click", () => setCameraZoom(Number(button.dataset.zoom))));
cameraSwitchButton.addEventListener("click", switchCamera);
cameraPreview.addEventListener("touchstart", startCameraPinch, { passive: false });
cameraPreview.addEventListener("touchmove", moveCameraPinch, { passive: false });
cameraPreview.addEventListener("touchend", endCameraPinch);
window.addEventListener("pagehide", stopCameraStream);
window.addEventListener("resize", updateCameraViewport);
if (window.visualViewport) window.visualViewport.addEventListener("resize", updateCameraViewport);
document.querySelector("#clearButton").addEventListener("click", clearFiles);
submitButton.addEventListener("click", () => uploadFiles());
initializeUploadGate();
if (document.querySelector("#weddingDateShort")) initializeSchedule();
const shareSection=document.querySelector("#share"), preweddingSection=document.querySelector("#prewedding-gallery"), registrySection=document.querySelector("#registry");
if (shareSection&&preweddingSection&&registrySection) { shareSection.after(preweddingSection); preweddingSection.after(registrySection); }
initializePreweddingGalleryPublic();
async function getConfig() { if (window.WEDDING_CONFIG?.supabaseUrl && window.WEDDING_CONFIG?.anonKey) return window.WEDDING_CONFIG; const response=await fetch("/api/upload-config",{cache:"no-store"}); const config=await response.json(); if(!response.ok) throw new Error(config.error||"Gallery configuration is unavailable."); return config; }
async function initializePreweddingGalleryPublic() { const section=document.querySelector("#prewedding-gallery"), carousel=document.querySelector("#preweddingCarousel"); if(!section||!carousel)return; try { const config=await getConfig(), bucket=config.publicBucket||"wedding-prewedding"; const response=await fetch(`${config.supabaseUrl}/storage/v1/object/list/${bucket}`,{method:"POST",headers:{apikey:config.anonKey,"Content-Type":"application/json"},body:JSON.stringify({prefix:"prewedding",limit:100,sortBy:{column:"name",order:"asc"}})}); const files=await response.json(); if(!response.ok)return; const images=files.filter(file=>/\.(jpe?g|png|webp|gif)$/i.test(file.name||"")).map(file=>({name:file.name,url:`${config.supabaseUrl}/storage/v1/object/public/${bucket}/prewedding/${encodeURIComponent(file.name)}`})); images.forEach((image,index)=>{const button=document.createElement("button"),img=document.createElement("img");button.type="button";button.className="gallery-image";img.src=image.url;img.alt="Our story before the wedding";button.append(img);button.addEventListener("click",()=>openPreweddingImage(image));if(!index)button.classList.add("active");carousel.append(button)}); if(!carousel.children.length)return; section.hidden=false;let current=0,slideshow=true;const controls=section.querySelectorAll("[data-gallery-view]"),lightbox=document.querySelector("#preweddingLightbox"),lightboxImage=document.querySelector("#preweddingLightboxImage"),lightboxCaption=document.querySelector("#preweddingLightboxCaption");function setView(view){slideshow=view==="slideshow";carousel.classList.toggle("gallery-grid",!slideshow);[...carousel.children].forEach(button=>button.classList.toggle("active",slideshow?false:true));controls.forEach(button=>button.classList.toggle("active",button.dataset.galleryView===view));if(slideshow)carousel.children[current]?.classList.add("active")}function openPreweddingImage(image){if(slideshow&&window.matchMedia("(min-width: 681px)").matches)return;lightboxImage.src=image.url;lightboxImage.alt="Our story before the wedding";lightboxCaption.textContent=image.name;if(lightbox.showModal)lightbox.showModal();else lightbox.setAttribute("open","")}controls.forEach(button=>button.addEventListener("click",()=>setView(button.dataset.galleryView)));document.querySelector(".image-lightbox-close").addEventListener("click",()=>lightbox.close());lightbox.addEventListener("click",event=>{if(event.target===lightbox)lightbox.close()});setInterval(()=>{if(slideshow){carousel.children[current]?.classList.remove("active");current=(current+1)%carousel.children.length;carousel.children[current]?.classList.add("active")}},5000)}catch{} }
async function initializePreweddingGallery() { const section=document.querySelector("#prewedding-gallery"), carousel=document.querySelector("#preweddingCarousel"); if(!section||!carousel)return; try { const config=await getConfig(); const response=await fetch(`${config.supabaseUrl}/storage/v1/object/list/${config.bucket}`,{method:"POST",headers:{apikey:config.anonKey,"Content-Type":"application/json"},body:JSON.stringify({prefix:"prewedding",limit:100,sortBy:{column:"name",order:"asc"}})}); const files=await response.json(); if(!response.ok)return; files.filter(file=>/\.(jpe?g|png|webp|gif)$/i.test(file.name||"")).forEach((file,index)=>{const img=document.createElement("img");img.src=`${config.supabaseUrl}/storage/v1/object/public/${config.bucket}/prewedding/${encodeURIComponent(file.name)}`;img.alt="Our story before the wedding";if(!index)img.className="active";carousel.append(img)}); if(!carousel.children.length)return; section.hidden=false;let current=0;setInterval(()=>{carousel.children[current].classList.remove("active");current=(current+1)%carousel.children.length;carousel.children[current].classList.add("active")},5000)}catch{} }
document.addEventListener("wedding:close-camera", () => { closeHighQualityCamera(); dismissCameraToast(); });
window.weddingCameraAppReady = true;

uploadInput.addEventListener("change", addFiles);
cameraInput.addEventListener("change", event => addFiles(event, true));

async function addFiles(event, uploadImmediately = false) {
  if (!uploadsUnlocked) return;
  const incomingFiles = [...event.target.files];
  const availableSlots = Math.max(0, MAX_FILES_PER_BATCH - selectedFiles.length);
  const validFiles = incomingFiles.filter(file => {
    if (file.type.startsWith("image/")) return file.size <= MAX_IMAGE_SIZE;
    if (file.type.startsWith("video/")) return file.size <= MAX_VIDEO_SIZE;
    return false;
  }).slice(0, availableSlots);
  const rejectedCount = incomingFiles.length - validFiles.length;
  if (validFiles.some(file => file.type.startsWith("image/") && file.size > 1.5 * 1024 * 1024)) setStatus("Optimizing photos for a faster upload…");
  const optimizedFiles = await Promise.all(validFiles.map(optimizeImage));

  selectedFiles.push(...optimizedFiles);
  event.target.value = "";
  showFiles();

  if (rejectedCount) {
    setStatus(`${rejectedCount} file${rejectedCount === 1 ? " was" : "s were"} skipped. Images can be 15 MB and videos 50 MB.`, "error");
  } else {
    setStatus("");
  }

  if (uploadImmediately && optimizedFiles.length) {
    await uploadFiles(optimizedFiles);
  }
}

async function optimizeImage(file) {
  if (!file.type.startsWith("image/")) return file;
  if (file.size <= 1.5 * 1024 * 1024 || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", .82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp", lastModified: file.lastModified });
  } catch (error) {
    console.warn("Photo optimization skipped.", error);
    return file;
  }
}

function clearFiles() {
  selectedFiles = [];
  showFiles();
  setStatus("");
}

function showFiles() {
  selection.hidden = selectedFiles.length === 0;
  submitButton.hidden = selectedFiles.length === 0;
  selectionCount.textContent = `${selectedFiles.length} ${selectedFiles.length === 1 ? "memory" : "memories"} ready`;
  selectionNames.textContent = selectedFiles.map(file => file.name).join(", ");
}

async function uploadFiles(files = selectedFiles, onProgress) {
  if (!files.length || !uploadsUnlocked) return;

  submitButton.disabled = true;
  const filesToUpload = [...files];
  const uploadedFiles = [];

  try {
    const config = await getUploadConfig();
    const uploader = await getUploaderIdentity(config);

    for (let index = 0; index < filesToUpload.length; index += 1) {
      const label = `Uploading ${index + 1} of ${filesToUpload.length}${uploader.familyName ? ` as ${uploader.familyName}` : ""}`;
      await uploadFile(filesToUpload[index], config, uploader, percent => {
        setStatus(`${label} · ${percent}%`);
        if (onProgress) onProgress(percent, index, filesToUpload.length);
      });
      uploadedFiles.push(filesToUpload[index]);
    }

    selectedFiles = selectedFiles.filter(file => !uploadedFiles.includes(file));
    showFiles();
    setStatus(`${filesToUpload.length} ${filesToUpload.length === 1 ? "memory was" : "memories were"} uploaded. Thank you!`, "success");
    document.dispatchEvent(new Event("wedding:photos-uploaded"));
  } catch (error) {
    console.error(error);
    selectedFiles = selectedFiles.filter(file => !uploadedFiles.includes(file));
    showFiles();
    setStatus(error.message || "The upload failed. Please try again.", "error");
  } finally {
    submitButton.disabled = false;
  }
}

function openPicker(input, showToast = false) {
  if (uploadsUnlocked) {
    input.click();
    return;
  }
  if (!showToast) return;
  if (cameraNoticeWasDismissed()) return;
  cameraToastMessage.textContent = unlockMessage;
  cameraToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dismissCameraToast(false), 5000);
}

async function openHighQualityCamera(showToast = false) {
  if (!uploadsUnlocked) {
    if (showToast) {
      cameraToastMessage.textContent = unlockMessage;
      cameraToast.hidden = false;
    }
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    cameraInput.click();
    return;
  }
  try {
    cameraRecorder.setAttribute("open", "");
    cameraRecorder.classList.add("active");
    document.documentElement.classList.add("camera-open");
    updateCameraViewport();
  } catch {
    cameraInput.click();
    return;
  }
  cameraResolution.textContent = "Starting high-quality camera…";
  try {
    const isAndroid = /Android/i.test(navigator.userAgent);
    const limitedAndroid = isAndroid && ((navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4));
    const requestedWidth = cameraQuality === "2160" ? 3840 : 1920;
    const requestedHeight = cameraQuality === "2160" ? 2160 : 1080;
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: cameraFacingMode },
        width: { ideal: requestedWidth },
        height: { ideal: requestedHeight },
        frameRate: { ideal: 60, max: 60 },
      },
      audio: true,
    });
    cameraPreview.srcObject = cameraStream;
    await cameraPreview.play();
    const videoTrack = cameraStream.getVideoTracks()[0];
    if (videoTrack && "contentHint" in videoTrack) videoTrack.contentHint = "motion";
    const settings = videoTrack && videoTrack.getSettings ? videoTrack.getSettings() : {};
    cameraVideoBitrate = cameraQuality === "2160" ? 8000000 : limitedAndroid ? 5000000 : 8000000;
    cameraResolution.textContent = settings.width && settings.height
      ? `Recording at ${settings.width} × ${settings.height}${settings.frameRate ? ` · ${Math.round(settings.frameRate)} FPS` : ""}`
      : "High-quality camera ready";
    const capabilities = videoTrack && videoTrack.getCapabilities ? videoTrack.getCapabilities() : null;
    const supports4K = !capabilities || !capabilities.width || capabilities.width.max >= 3840;
    cameraQualityButtons.forEach(button => {
      button.disabled = button.dataset.quality === "2160" && !supports4K;
      button.classList.toggle("active", button.dataset.quality === cameraQuality);
    });
    cameraQualityButton.textContent = cameraQuality === "2160" ? "4K" : "1080p";
    cameraQualityControl.hidden = true;
    hardwareCameraZoom = !!(capabilities && capabilities.zoom);
    if (hardwareCameraZoom) {
      cameraZoom.min = capabilities.zoom.min;
      cameraZoom.max = capabilities.zoom.max;
      cameraZoom.step = capabilities.zoom.step || .1;
      cameraZoom.value = settings.zoom || capabilities.zoom.min;
      cameraZoomValue.value = `${Number(cameraZoom.value).toFixed(1)}×`;
      cameraZoomControl.hidden = false;
      cameraResolution.textContent += " · Pinch to zoom";
    } else {
      digitalCameraZoom = 1;
      cameraZoom.min = 1;
      cameraZoom.max = 3;
      cameraZoom.step = .1;
      cameraZoom.value = 1;
      cameraZoomValue.value = "1.0×";
      cameraZoomControl.hidden = false;
      cameraResolution.textContent += " · Digital pinch to zoom";
    }
    cameraZoomButtons.forEach(button => {
      const value = Number(button.dataset.zoom);
      button.disabled = value < Number(cameraZoom.min) || value > Number(cameraZoom.max);
    });
    updateZoomButtons();
    hardwareCameraExposure = !!(capabilities && capabilities.exposureCompensation);
    if (hardwareCameraExposure) {
      cameraExposureMinimum = capabilities.exposureCompensation.min;
      cameraExposureMaximum = capabilities.exposureCompensation.max;
    } else {
      cameraExposureMinimum = -2;
      cameraExposureMaximum = 2;
    }
    cameraExposureButtons.forEach(button => {
      const value = Number(button.dataset.exposure);
      button.disabled = value < cameraExposureMinimum || value > cameraExposureMaximum;
    });
    digitalCameraExposure = 0;
    updateExposureButtons(0);
    cameraExposureButton.hidden = false;
    cameraExposureControl.hidden = true;
  } catch (error) {
    closeHighQualityCamera();
    setStatus("High-quality camera could not open. Opening your phone camera instead.", "error");
    cameraInput.click();
  }
}

async function applyCameraZoom() {
  const track = cameraStream && cameraStream.getVideoTracks()[0];
  if (!track) return;
  const zoom = Number(cameraZoom.value);
  cameraZoomValue.value = `${zoom.toFixed(1)}×`;
  updateZoomButtons();
  if (!hardwareCameraZoom) {
    digitalCameraZoom = zoom;
    cameraPreview.style.transform = `scale(${zoom})`;
    return;
  }
  try {
    await track.applyConstraints({ advanced: [{ zoom }] });
  } catch (error) {
    console.warn("Camera zoom is unavailable.", error);
  }
}

function setCameraZoom(value) {
  cameraZoom.value = Math.min(Number(cameraZoom.max), Math.max(Number(cameraZoom.min), value));
  applyCameraZoom();
}

function updateZoomButtons() {
  const active = Number(cameraZoom.value);
  cameraZoomButtons.forEach(button => button.classList.toggle("active", Math.abs(Number(button.dataset.zoom) - active) < .06));
}

function setCameraExposure(value) {
  const exposure = Math.min(cameraExposureMaximum, Math.max(cameraExposureMinimum, value));
  cameraExposureControl.hidden = true;
  updateExposureButtons(exposure);
  applyCameraExposure(exposure);
}

function updateExposureButtons(exposure) {
  cameraExposureValue.textContent = exposure > 0 ? `+${exposure.toFixed(1)}` : exposure.toFixed(1);
  cameraExposureButtons.forEach(button => button.classList.toggle("active", Number(button.dataset.exposure) === exposure));
}

async function applyCameraExposure(exposure) {
  const track = cameraStream && cameraStream.getVideoTracks()[0];
  if (!track) return;
  if (!hardwareCameraExposure) {
    digitalCameraExposure = exposure;
    cameraPreview.style.filter = `brightness(${Math.pow(2, exposure / 2)})`;
    return;
  }
  try {
    await track.applyConstraints({ advanced: [{ exposureCompensation: exposure }] });
  } catch (error) {
    console.warn("Camera exposure control is unavailable.", error);
  }
}

function switchCamera() {
  cameraFacingMode = cameraFacingMode === "environment" ? "user" : "environment";
  closeHighQualityCamera();
  openHighQualityCamera(false);
}

function setCameraQuality(quality) {
  const button = document.querySelector(`[data-quality="${quality}"]`);
  if (!button || button.disabled || cameraQuality === quality) {
    cameraQualityControl.hidden = true;
    return;
  }
  cameraQuality = quality;
  cameraQualityButton.textContent = quality === "2160" ? "4K" : "1080p";
  closeHighQualityCamera();
  openHighQualityCamera(false);
}

function startCameraPinch(event) {
  if (event.touches.length !== 2 || cameraZoomControl.hidden) return;
  event.preventDefault();
  pinchStartDistance = getTouchDistance(event.touches);
  pinchStartZoom = Number(cameraZoom.value);
}

function moveCameraPinch(event) {
  if (event.touches.length !== 2 || !pinchStartDistance || cameraZoomControl.hidden) return;
  event.preventDefault();
  const ratio = getTouchDistance(event.touches) / pinchStartDistance;
  const minimum = Number(cameraZoom.min);
  const maximum = Number(cameraZoom.max);
  cameraZoom.value = Math.min(maximum, Math.max(minimum, pinchStartZoom * ratio));
  applyCameraZoom();
}

function endCameraPinch() {
  pinchStartDistance = undefined;
  pinchStartZoom = undefined;
}

function getTouchDistance(touches) {
  return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
}

function updateCameraViewport() {
  const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  if (height) cameraRecorder.style.setProperty("--camera-height", `${Math.round(height)}px`);
}

function toggleCameraMode() {
  if (mediaRecorder && mediaRecorder.state === "recording") return;
  cameraMode = cameraMode === "photo" ? "video" : "photo";
  cameraRecorder.classList.toggle("video-mode", cameraMode === "video");
  recordVideoButton.textContent = cameraMode === "video" ? "Photo" : "Video";
  takePhotoButton.setAttribute("aria-label", cameraMode === "video" ? "Start video recording" : "Take photo");
}

function captureInSelectedMode() {
  if (cameraMode === "photo") {
    takeHighResolutionPhoto();
  } else if (mediaRecorder && mediaRecorder.state === "recording") {
    stopHighResolutionVideo();
  } else {
    startHighResolutionVideo();
  }
}

async function takeHighResolutionPhoto() {
  if (!cameraStream || !cameraPreview.videoWidth) return;
  takePhotoButton.disabled = true;
  const readyMessage = cameraResolution.textContent;
  const canvas = document.createElement("canvas");
  canvas.width = cameraPreview.videoWidth;
  canvas.height = cameraPreview.videoHeight;
  const captureContext = canvas.getContext("2d");
  if (!hardwareCameraExposure && digitalCameraExposure && "filter" in captureContext) {
    captureContext.filter = `brightness(${Math.pow(2, digitalCameraExposure / 2)})`;
  }
  if (!hardwareCameraZoom && digitalCameraZoom > 1) {
    const sourceWidth = cameraPreview.videoWidth / digitalCameraZoom;
    const sourceHeight = cameraPreview.videoHeight / digitalCameraZoom;
    const sourceX = (cameraPreview.videoWidth - sourceWidth) / 2;
    const sourceY = (cameraPreview.videoHeight - sourceHeight) / 2;
    captureContext.drawImage(cameraPreview, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
  } else {
    captureContext.drawImage(cameraPreview, 0, 0, canvas.width, canvas.height);
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .95));
  if (!blob) {
    takePhotoButton.disabled = false;
    return;
  }
  const file = new File([blob], `wedding-${Date.now()}.jpg`, { type: "image/jpeg" });
  setLastCapturedFile(file);
  cameraResolution.textContent = "Photo captured · Uploading automatically…";
  const uploaded = await uploadCapturedFile(file, "Photo");
  if (cameraStream) {
    cameraResolution.textContent = uploaded ? "Photo uploaded · Ready for another" : "Upload failed · Photo kept for retry";
    setTimeout(() => { if (cameraStream) cameraResolution.textContent = readyMessage; }, 1600);
  }
  takePhotoButton.disabled = false;
}

function startHighResolutionVideo() {
  if (!cameraStream || (mediaRecorder && mediaRecorder.state === "recording")) return;
  const mimeTypes = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"];
  const mimeType = mimeTypes.find(type => MediaRecorder.isTypeSupported(type)) || "";
  recordedChunks = [];
  discardRecording = false;
  try {
    mediaRecorder = new MediaRecorder(cameraStream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: cameraVideoBitrate,
      audioBitsPerSecond: 128000,
    });
  } catch {
    mediaRecorder = new MediaRecorder(cameraStream);
  }
  mediaRecorder.addEventListener("dataavailable", event => { if (event.data.size) recordedChunks.push(event.data); });
  mediaRecorder.addEventListener("stop", finishHighResolutionVideo, { once: true });
  mediaRecorder.start();
  recordVideoButton.hidden = true;
  cameraSwitchButton.hidden = true;
  takePhotoButton.classList.add("recording");
  takePhotoButton.setAttribute("aria-label", "Stop video recording");
  recordingStartedAt = Date.now();
  recordingDuration.hidden = false;
  updateRecordingDuration();
  recordingClock = setInterval(updateRecordingDuration, 250);
  recordingTimer = setTimeout(stopHighResolutionVideo, 45000);
}

function updateRecordingDuration() {
  const seconds = Math.min(45, Math.floor((Date.now() - recordingStartedAt) / 1000));
  recordingDuration.textContent = `Recording · 00:${String(seconds).padStart(2, "0")} / 00:45`;
}

function stopHighResolutionVideo() {
  if (mediaRecorder && mediaRecorder.state === "recording") mediaRecorder.stop();
}

async function finishHighResolutionVideo() {
  clearTimeout(recordingTimer);
  clearInterval(recordingClock);
  if (discardRecording) return;
  const type = (mediaRecorder.mimeType || (recordedChunks[0] && recordedChunks[0].type) || "video/webm").split(";")[0];
  const blob = new Blob(recordedChunks, { type });
  const extension = type.includes("mp4") ? "mp4" : "webm";
  const file = new File([blob], `wedding-${Date.now()}.${extension}`, { type });
  recordVideoButton.hidden = false;
  cameraSwitchButton.hidden = false;
  takePhotoButton.classList.remove("recording");
  takePhotoButton.setAttribute("aria-label", "Start video recording");
  recordingDuration.hidden = true;
  setLastCapturedFile(file);
  if (file.size > MAX_VIDEO_SIZE) {
    setStatus("The recording exceeded 50 MB. Please record a shorter video.", "error");
    showCaptureFeedback("Video saved · Too large to upload", true, 0, true);
    return;
  }
  await uploadCapturedFile(file, "Video");
}

function setLastCapturedFile(file) {
  lastCapturedFile = file;
}

function showCaptureFeedback(message, flash = false, percent = 0, autoHide = false) {
  clearTimeout(captureFeedbackTimer);
  captureFeedbackText.textContent = message;
  captureProgress.value = percent;
  captureProgressText.textContent = `${percent}%`;
  captureFeedbackIcon.textContent = percent === 100 ? "" : "↑";
  if (percent === 100) {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("width", "18");
    icon.setAttribute("height", "18");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "m5 12 4 4 10-10");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    icon.append(path);
    captureFeedbackIcon.append(icon);
  }
  captureFeedback.hidden = false;
  if (flash) {
    cameraRecorder.classList.remove("flash");
    void cameraRecorder.offsetWidth;
    cameraRecorder.classList.add("flash");
  }
  if (autoHide) captureFeedbackTimer = setTimeout(() => { captureFeedback.hidden = true; }, 2200);
}

async function uploadCapturedFile(file, typeLabel) {
  selectedFiles.push(file);
  showFiles();
  showCaptureFeedback(`${typeLabel} taken · Uploading`, true, 0);
  await uploadFiles([file], percent => showCaptureFeedback(`${typeLabel} taken · Uploading`, false, percent));
  const uploaded = !selectedFiles.includes(file);
  showCaptureFeedback(uploaded ? `${typeLabel} uploaded` : `${typeLabel} taken · Upload failed`, false, uploaded ? 100 : captureProgress.value, true);
  return uploaded;
}

function closeHighQualityCamera() {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    discardRecording = true;
    mediaRecorder.stop();
  }
  clearTimeout(recordingTimer);
  clearInterval(recordingClock);
  stopCameraStream();
  recordVideoButton.hidden = false;
  takePhotoButton.hidden = false;
  cameraSwitchButton.hidden = false;
  takePhotoButton.classList.remove("recording");
  takePhotoButton.disabled = false;
  recordingDuration.hidden = true;
  captureFeedback.hidden = true;
  clearTimeout(captureFeedbackTimer);
  cameraZoomControl.hidden = true;
  cameraExposureControl.hidden = true;
  cameraQualityControl.hidden = true;
  hardwareCameraZoom = false;
  digitalCameraZoom = 1;
  hardwareCameraExposure = false;
  digitalCameraExposure = 0;
  cameraPreview.style.transform = "";
  cameraPreview.style.filter = "";
  cameraRecorder.classList.remove("active");
  cameraRecorder.removeAttribute("open");
  document.documentElement.classList.remove("camera-open");
}

function stopCameraStream() {
  if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
  cameraStream = undefined;
  cameraPreview.srcObject = null;
}

function dismissCameraToast(remember = false) {
  cameraToast.hidden = true;
  clearTimeout(toastTimer);
  if (remember && unlockMessage) {
    try { localStorage.setItem(CAMERA_NOTICE_KEY, unlockMessage); } catch {}
  }
}

function cameraNoticeWasDismissed() {
  try { return localStorage.getItem(CAMERA_NOTICE_KEY) === unlockMessage; } catch { return false; }
}

async function initializeUploadGate() {
  let unlockAt;
  try {
    const config = await getUploadConfig();
    const response = await fetch(`/api/site-settings?select=upload_unlock_at&_=${Date.now()}`, { cache: "no-store" });
    const rows = await response.json();
    if (response.ok && rows[0] && rows[0].upload_unlock_at) unlockAt = rows[0].upload_unlock_at;
  } catch (error) {
    console.warn("Photo sharing date is unavailable.", error);
  }

  const unlockDate = parseSiteDate(unlockAt);
  uploadsUnlocked = Number.isFinite(unlockDate.getTime()) && Date.now() >= unlockDate.getTime();
  uploadGate.classList.toggle("locked", !uploadsUnlocked);
  uploadLock.hidden = uploadsUnlocked;
  if (!uploadsUnlocked) {
    unlockMessage = Number.isFinite(unlockDate.getTime())
      ? `Photo sharing opens ${new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month:"long", day:"numeric", year:"numeric", hour:"numeric", minute:"2-digit" }).format(unlockDate)}.`
      : "Photo sharing is not open yet.";
    uploadLockMessage.textContent = unlockMessage;
    floatingCameraButton.setAttribute("aria-label", `Camera locked. ${unlockMessage}`);
  }
}

async function initializeSchedule() {
  try {
    const config = await getUploadConfig();
    const fields = "upload_unlock_at,ceremony_time,ceremony_location,celebration_time,celebration_location";
    const response = await fetch(`/api/site-settings?select=${encodeURIComponent(fields)}&_=${Date.now()}`, { cache: "no-store" });
    let rows = await response.json();
    if (!response.ok || !rows[0]) {
      const fallback = await fetch(`/api/site-settings?select=upload_unlock_at&_=${Date.now()}`, { cache: "no-store" });
      rows = await fallback.json();
      if (!fallback.ok || !rows[0]) return;
    }
    for (const event of ["ceremony", "celebration"]) {
      const time = rows[0][`${event}_time`];
      const location = rows[0][`${event}_location`];
      if (time) document.querySelector(`#${event}Time`).textContent = formatScheduleTime(time);
      if (location) document.querySelector(`#${event}Location`).textContent = location;
    }
  } catch (error) {
    console.warn("Using default schedule details.", error);
  }
}

function parseSiteDate(value) {
  if (value instanceof Date) return value;
  const normalized = String(value || "").trim().replace(" ", "T");
  return new Date(normalized);
}

function formatScheduleTime(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(value || "");
  if (!match) return value || "Time to be announced";
  const hours = Number(match[1]);
  return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? "PM" : "AM"}`;
}

async function getUploadConfig() {
  if (window.WEDDING_CONFIG && window.WEDDING_CONFIG.supabaseUrl && window.WEDDING_CONFIG.anonKey) {
    return window.WEDDING_CONFIG;
  }

  const response = await fetch("/api/upload-config", { cache: "no-store" });
  const config = await response.json();

  if (!response.ok) {
    throw new Error(config.error || "Photo uploads are not configured.");
  }

  return config;
}

async function getUploaderIdentity(config) {
  const stored = localStorage.getItem(RSVP_SESSION_KEY);
  if (!stored) {
    return anonymousUploader(config);
  }

  let session;
  try {
    session = JSON.parse(stored);
  } catch {
    localStorage.removeItem(RSVP_SESSION_KEY);
    return anonymousUploader(config);
  }

  if (!session.refresh_token) {
    localStorage.removeItem(RSVP_SESSION_KEY);
    return anonymousUploader(config);
  }

  if (!session.expires_at || session.expires_at * 1000 <= Date.now() + 60000) {
    const refreshResponse = await fetch(`${config.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: config.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    const refreshed = await refreshResponse.json();
    if (!refreshResponse.ok) {
      localStorage.removeItem(RSVP_SESSION_KEY);
      return anonymousUploader(config);
    }
    session = refreshed;
    localStorage.setItem(RSVP_SESSION_KEY, JSON.stringify(session));
  }

  const authHeaders = { apikey: config.anonKey, Authorization: `Bearer ${session.access_token}` };
  const userResponse = await fetch(`${config.supabaseUrl}/auth/v1/user`, { headers: authHeaders });
  if (!userResponse.ok) {
    localStorage.removeItem(RSVP_SESSION_KEY);
    return anonymousUploader(config);
  }
  const user = await userResponse.json();
  const rsvpResponse = await fetch(`${config.supabaseUrl}/rest/v1/rsvps?select=family_name&user_id=eq.${encodeURIComponent(user.id)}&limit=1`, { headers: authHeaders });
  const reservations = await rsvpResponse.json();
  if (!rsvpResponse.ok) throw new Error(reservations.message || "Unable to load your reservation name.");
  if (!reservations[0] || !reservations[0].family_name) return anonymousUploader(config);

  return { userId: user.id, familyName: reservations[0].family_name, accessToken: session.access_token };
}

function anonymousUploader(config) {
  return { userId: null, familyName: null, accessToken: config.anonKey };
}

async function uploadFile(file, config, uploader, onProgress) {
  const extension = file.name.includes(".") ? file.name.split(".").pop().toLowerCase() : "jpg";
  const dateFolder = new Date().toISOString().slice(0, 10);
  const ownerFolder = uploader.userId || "anonymous";
  const objectName = `guest/${ownerFolder}/${dateFolder}/${createObjectId()}.${extension}`;
  const objectPath = objectName.split("/").map(encodeURIComponent).join("/");
  const url = `${config.supabaseUrl}/storage/v1/object/${config.bucket}/${objectPath}`;
  const headers = { apikey: config.anonKey, Authorization: `Bearer ${uploader.accessToken}`, "Content-Type": file.type, "x-upsert": "false" };

  for (let attempt = 1; attempt <= MAX_UPLOAD_ATTEMPTS; attempt += 1) {
    const result = await uploadRequest(url, headers, file, onProgress);
    if (result.ok) return;
    const canRetry = result.status === 0 || result.status >= 500;
    if (!canRetry || attempt === MAX_UPLOAD_ATTEMPTS) {
      throw new Error(result.message || `Upload failed (${result.status || "network error"}).`);
    }
    setStatus(`Connection interrupted. Retrying (${attempt + 1}/${MAX_UPLOAD_ATTEMPTS})…`);
    await new Promise(resolve => setTimeout(resolve, attempt * 700));
  }
}

function uploadRequest(url, headers, file, onProgress) {
  return new Promise(resolve => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    Object.entries(headers).forEach(([name, value]) => request.setRequestHeader(name, value));
    request.upload.addEventListener("progress", event => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    });
    request.addEventListener("load", () => {
      let details = {};
      try { details = JSON.parse(request.responseText); } catch {}
      resolve({ ok: request.status >= 200 && request.status < 300, status: request.status, message: details.message || details.error });
    });
    request.addEventListener("error", () => resolve({ ok: false, status: 0, message: "Network connection lost." }));
    request.addEventListener("timeout", () => resolve({ ok: false, status: 0, message: "Upload timed out." }));
    request.timeout = 45000;
    request.send(file);
  });
}

function createObjectId() {
  const webCrypto = window.crypto;

  if (webCrypto && typeof webCrypto.randomUUID === "function") {
    return webCrypto.randomUUID();
  }

  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    const bytes = webCrypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map(byte => byte.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function setStatus(message, type = "") {
  uploadStatus.textContent = message;
  uploadStatus.className = `upload-status${type ? ` ${type}` : ""}`;
}
