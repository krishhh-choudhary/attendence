import { useCallback, useEffect, useRef, useState } from "react";

function formatClockNow() {
  return new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

export default function CameraPunchModal({
  employeeName,
  employeeBadge,
  isSubmitting,
  submitError,
  onClose,
  onConfirmPunchIn,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const mountedRef = useRef(true);

  const [cameraState, setCameraState] = useState("starting");
  const [cameraError, setCameraError] = useState("");
  const [capturedPhoto, setCapturedPhoto] = useState("");
  const [notes, setNotes] = useState("");
  const [liveClock, setLiveClock] = useState(formatClockNow);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const acquireCamera = useCallback(async () => {
    stopStream();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      await Promise.resolve();
      if (mountedRef.current) {
        setCameraState("error");
        setCameraError(
          "Camera API is unavailable in this browser context. Allow camera permissions on localhost/HTTPS or punch in without a photo.",
        );
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraState("ready");
      setCameraError("");
    } catch (error) {
      if (!mountedRef.current) return;
      setCameraState("error");
      if (error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError") {
        setCameraError(
          "Camera access was blocked. Please allow camera permissions in your browser and click Retry Camera.",
        );
      } else if (error?.name === "NotFoundError" || error?.name === "DevicesNotFoundError") {
        setCameraError(
          "No webcam was detected on this device. Connect a camera and retry, or punch in without a photo.",
        );
      } else {
        setCameraError(
          error?.message || "Unable to access your camera. Please check browser permissions.",
        );
      }
    }
  }, [stopStream]);

  useEffect(() => {
    mountedRef.current = true;
    const starterId = window.setTimeout(() => {
      void acquireCamera();
    }, 0);

    const clockId = window.setInterval(() => {
      setLiveClock(formatClockNow());
    }, 1000);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(starterId);
      window.clearInterval(clockId);
      stopStream();
    };
  }, [acquireCamera, stopStream]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmitting) {
        stopStream();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose, stopStream]);

  const handleRetryCamera = () => {
    setCameraState("starting");
    setCameraError("");
    void acquireCamera();
  };

  const captureFrameFromVideo = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      setCameraError("Camera feed is still initializing. Wait a moment and try again.");
      return "";
    }

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const targetWidth = Math.min(width, 480);
    const targetHeight = Math.round((height / width) * targetWidth);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    ctx.translate(targetWidth, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

    return canvas.toDataURL("image/jpeg", 0.78);
  };

  const handlePreviewCapture = () => {
    const dataUrl = captureFrameFromVideo();
    if (!dataUrl) return;
    setCapturedPhoto(dataUrl);
    stopStream();
  };

  const handleRetake = () => {
    setCapturedPhoto("");
    setCameraState("starting");
    setCameraError("");
    void acquireCamera();
  };

  const handleQuickPunchIn = async () => {
    const dataUrl = capturedPhoto || captureFrameFromVideo();
    if (!dataUrl) return;
    if (!capturedPhoto) {
      setCapturedPhoto(dataUrl);
      stopStream();
    }
    await onConfirmPunchIn({ photoDataUrl: dataUrl, notes });
  };

  const handleFallbackPunchIn = async () => {
    stopStream();
    await onConfirmPunchIn({ photoDataUrl: null, notes });
  };

  const handleClose = () => {
    if (isSubmitting) return;
    stopStream();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        className="employee-modal camera-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="camera-punch-title"
      >
        <div className="modal-header">
          <div>
            <p>CAMERA VERIFICATION · PUNCH IN</p>
            <h2 id="camera-punch-title">Verify identity to punch in</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close punch in camera"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            ×
          </button>
        </div>

        <div className="camera-modal-body">
          <div className="camera-meta-strip">
            <div className="camera-user-chip">
              <strong>{employeeName}</strong>
              {employeeBadge && <span>{employeeBadge}</span>}
            </div>
            <span className="camera-live-clock">{liveClock}</span>
          </div>

          {submitError && (
            <div className="employee-modal-error" role="alert">
              {submitError}
            </div>
          )}

          <div className="camera-viewport">
            {capturedPhoto ? (
              <img
                src={capturedPhoto}
                alt="Captured punch-in selfie"
                className="camera-snapshot-img"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={cameraState === "ready" ? "camera-video active" : "camera-video"}
                />
                {cameraState === "ready" && (
                  <>
                    <div className="camera-reticle" aria-hidden="true" />
                    <span className="camera-live-pill">
                      <i aria-hidden="true" />
                      CAMERA LIVE
                    </span>
                  </>
                )}
                {cameraState === "starting" && (
                  <div className="camera-overlay-state">
                    <span className="spinner camera-spinner" aria-hidden="true" />
                    <strong>Starting camera...</strong>
                    <span>Allow browser camera permission if prompted.</span>
                  </div>
                )}
                {cameraState === "error" && (
                  <div className="camera-overlay-state error">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M15 8v8H4V8h11Zm0 2 5-2v8l-5-2M3 3l18 18" />
                    </svg>
                    <strong>Camera unavailable</strong>
                    <span>{cameraError}</span>
                    <button
                      type="button"
                      className="camera-retry-btn"
                      onClick={handleRetryCamera}
                      disabled={isSubmitting}
                    >
                      Retry Camera
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="camera-notes-field">
            <label htmlFor="punch-in-notes">Work note / location (optional)</label>
            <input
              id="punch-in-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="e.g. Main office floor 2, or Working remote"
              disabled={isSubmitting}
            />
          </div>

          <div className="modal-actions camera-actions">
            <button
              type="button"
              className="modal-cancel"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>

            {capturedPhoto ? (
              <>
                <button
                  type="button"
                  className="modal-cancel"
                  onClick={handleRetake}
                  disabled={isSubmitting}
                >
                  Retake Photo
                </button>
                <button
                  type="button"
                  className="modal-submit"
                  onClick={handleQuickPunchIn}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Punching In..." : "Confirm Punch In"}
                </button>
              </>
            ) : cameraState === "ready" ? (
              <>
                <button
                  type="button"
                  className="modal-cancel"
                  onClick={handlePreviewCapture}
                  disabled={isSubmitting}
                >
                  Preview Shot
                </button>
                <button
                  type="button"
                  className="modal-submit"
                  onClick={handleQuickPunchIn}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Punching In..." : "Capture & Punch In"}
                </button>
              </>
            ) : cameraState === "error" ? (
              <button
                type="button"
                className="modal-submit"
                onClick={handleFallbackPunchIn}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Punching In..." : "Punch In Without Photo"}
              </button>
            ) : (
              <button type="button" className="modal-submit" disabled>
                Waiting for Camera...
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
