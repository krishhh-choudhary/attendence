import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeVideoFrame, isFaceBoxCentered } from "../utils/frameDetection";

const REQUIRED_HOLD_TICKS = 3;
const DETECTION_INTERVAL_MS = 450;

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
  const submittedRef = useRef(false);
  const streakRef = useRef(0);
  const notesRef = useRef("");
  const analysisCanvasRef = useRef(null);
  const faceDetectorRef = useRef(null);

  const [cameraState, setCameraState] = useState("starting");
  const [cameraError, setCameraError] = useState("");
  const [capturedPhoto, setCapturedPhoto] = useState("");
  const [notes, setNotes] = useState("");
  const [autoCapture, setAutoCapture] = useState(true);
  const [frameStatus, setFrameStatus] = useState("searching");
  const [holdTicks, setHoldTicks] = useState(0);
  const [flashActive, setFlashActive] = useState(false);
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
      streakRef.current = 0;
      setHoldTicks(0);
      setFrameStatus("searching");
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

  const captureFrameFromVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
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
  }, []);

  const submitCapturedPhoto = useCallback(
    async (dataUrl) => {
      const ok = await onConfirmPunchIn({
        photoDataUrl: dataUrl,
        notes: notesRef.current,
      });
      if (!ok && mountedRef.current) {
        submittedRef.current = false;
        setAutoCapture(false);
        setFrameStatus("captured");
      }
    },
    [onConfirmPunchIn],
  );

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
    if (!autoCapture || cameraState !== "ready" || capturedPhoto || isSubmitting) {
      return undefined;
    }

    let cancelled = false;
    let inFlight = false;

    if ("FaceDetector" in window && !faceDetectorRef.current) {
      try {
        faceDetectorRef.current = new window.FaceDetector({
          fastMode: true,
          maxDetectedFaces: 2,
        });
      } catch {
        faceDetectorRef.current = null;
      }
    }

    if (!analysisCanvasRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = 96;
      canvas.height = 60;
      analysisCanvasRef.current = canvas;
    }

    const inspectFrame = async () => {
      if (cancelled || inFlight || submittedRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return;
      }

      inFlight = true;
      try {
        let inFrame = false;
        let nextReason = "searching";

        if (faceDetectorRef.current) {
          try {
            const faces = await faceDetectorRef.current.detect(video);
            if (faces.length > 0) {
              const centered = faces.some((face) =>
                isFaceBoxCentered(face.boundingBox, video.videoWidth, video.videoHeight),
              );
              if (centered) {
                inFrame = true;
                nextReason = "locked";
              } else {
                nextReason = "off-center";
              }
            }
          } catch {
            faceDetectorRef.current = null;
          }
        }

        if (!inFrame && nextReason !== "off-center") {
          const canvas = analysisCanvasRef.current;
          const ctx = canvas?.getContext("2d", { willReadFrequently: true });
          if (ctx && canvas) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const analysis = analyzeVideoFrame(imageData.data, canvas.width, canvas.height);
            if (analysis.inFrame) {
              inFrame = true;
              nextReason = "locked";
            } else if (analysis.reason === "too-dark") {
              nextReason = "too-dark";
            } else {
              nextReason = "searching";
            }
          }
        }

        if (cancelled || !mountedRef.current || submittedRef.current) return;

        if (inFrame) {
          streakRef.current += 1;
          const nextTicks = streakRef.current;
          setFrameStatus("locked");
          setHoldTicks(nextTicks);

          if (nextTicks >= REQUIRED_HOLD_TICKS) {
            submittedRef.current = true;
            const dataUrl = captureFrameFromVideo();
            if (!dataUrl) {
              submittedRef.current = false;
              streakRef.current = 0;
              setHoldTicks(0);
              setFrameStatus("searching");
              return;
            }
            stopStream();
            setFlashActive(true);
            window.setTimeout(() => {
              if (mountedRef.current) setFlashActive(false);
            }, 240);
            setCapturedPhoto(dataUrl);
            setFrameStatus("captured");
            void submitCapturedPhoto(dataUrl);
          }
        } else {
          streakRef.current = 0;
          setHoldTicks(0);
          setFrameStatus(nextReason);
        }
      } finally {
        inFlight = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void inspectFrame();
    }, DETECTION_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [autoCapture, cameraState, capturedPhoto, captureFrameFromVideo, isSubmitting, stopStream, submitCapturedPhoto]);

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
    submittedRef.current = false;
    streakRef.current = 0;
    setHoldTicks(0);
    setFrameStatus("searching");
    setCameraState("starting");
    setCameraError("");
    void acquireCamera();
  };

  const handlePreviewCapture = () => {
    const dataUrl = captureFrameFromVideo();
    if (!dataUrl) {
      setCameraError("Camera feed is still initializing. Wait a moment and try again.");
      return;
    }
    setCapturedPhoto(dataUrl);
    setFrameStatus("captured");
    stopStream();
  };

  const handleRetake = () => {
    submittedRef.current = false;
    streakRef.current = 0;
    setCapturedPhoto("");
    setHoldTicks(0);
    setFrameStatus("searching");
    setCameraState("starting");
    setCameraError("");
    void acquireCamera();
  };

  const handleQuickPunchIn = async () => {
    if (submittedRef.current) return;
    const dataUrl = capturedPhoto || captureFrameFromVideo();
    if (!dataUrl) {
      setCameraError("Camera feed is still initializing. Wait a moment and try again.");
      return;
    }
    submittedRef.current = true;
    if (!capturedPhoto) {
      setFlashActive(true);
      window.setTimeout(() => {
        if (mountedRef.current) setFlashActive(false);
      }, 240);
      setCapturedPhoto(dataUrl);
      setFrameStatus("captured");
      stopStream();
    }
    await submitCapturedPhoto(dataUrl);
  };

  const handleFallbackPunchIn = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    stopStream();
    await submitCapturedPhoto(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    stopStream();
    onClose();
  };

  const handleToggleAutoCapture = (checked) => {
    streakRef.current = 0;
    setHoldTicks(0);
    setFrameStatus("searching");
    setAutoCapture(checked);
  };

  const countdownRemaining = Math.max(1, REQUIRED_HOLD_TICKS - holdTicks + 1);
  const holdPercent = Math.min(100, Math.round((holdTicks / REQUIRED_HOLD_TICKS) * 100));

  const liveBadgeText = !autoCapture
    ? "MANUAL SHUTTER"
    : frameStatus === "locked"
      ? `IN FRAME · CAPTURING IN ${countdownRemaining}`
      : frameStatus === "too-dark"
        ? "LOW LIGHT · MOVE TO LIGHT"
        : frameStatus === "off-center"
          ? "CENTER FACE INSIDE FRAME"
          : "POSITION FACE INSIDE FRAME";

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
            <p>AUTO CAMERA VERIFICATION · PUNCH IN</p>
            <h2 id="camera-punch-title">Step in frame to punch in</h2>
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
              <>
                <img
                  src={capturedPhoto}
                  alt="Captured punch-in selfie"
                  className="camera-snapshot-img"
                />
                <span className="camera-live-pill locked">
                  <i aria-hidden="true" />
                  {isSubmitting ? "CAPTURED · PUNCHING IN..." : "SNAPSHOT READY"}
                </span>
              </>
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
                    <div
                      className={`camera-reticle ${frameStatus === "locked" ? "locked" : frameStatus === "too-dark" ? "warning" : ""}`}
                      aria-hidden="true"
                    />
                    {autoCapture && frameStatus !== "locked" && (
                      <div className="camera-scan-beam" aria-hidden="true" />
                    )}
                    <span
                      className={`camera-live-pill ${frameStatus === "locked" ? "locked" : frameStatus === "too-dark" ? "warning" : ""}`}
                    >
                      <i aria-hidden="true" />
                      {liveBadgeText}
                    </span>
                    {autoCapture && holdTicks > 0 && (
                      <div className="camera-progress-track" aria-hidden="true">
                        <div className="camera-progress-fill" style={{ width: `${holdPercent}%` }} />
                      </div>
                    )}
                  </>
                )}
                {cameraState === "starting" && (
                  <div className="camera-overlay-state">
                    <span className="spinner camera-spinner" aria-hidden="true" />
                    <strong>Starting camera...</strong>
                    <span>Photo captures automatically once your face is in frame.</span>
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
            {flashActive && <div className="camera-flash" aria-hidden="true" />}
          </div>

          <div className="camera-controls-row">
            <label className="camera-auto-toggle">
              <input
                type="checkbox"
                checked={autoCapture}
                onChange={(event) => handleToggleAutoCapture(event.target.checked)}
                disabled={isSubmitting || Boolean(capturedPhoto)}
              />
              <span>Auto-capture &amp; punch in when in frame</span>
            </label>
          </div>

          <div className="camera-notes-field">
            <label htmlFor="punch-in-notes">Work note / location (optional)</label>
            <input
              id="punch-in-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(event) => {
                notesRef.current = event.target.value;
                setNotes(event.target.value);
              }}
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
                  {isSubmitting ? "Punching In..." : "Capture Now"}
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
