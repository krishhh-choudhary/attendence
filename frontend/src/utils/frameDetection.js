/**
 * Analyze a downscaled RGBA video frame to determine whether a person is positioned
 * inside the center framing reticle and the image is bright/sharp enough to capture.
 */
export function analyzeVideoFrame(rgba, width, height) {
  if (!rgba || width <= 0 || height <= 0) {
    return { inFrame: false, reason: "empty", skinRatio: 0, avgLuma: 0, avgEdge: 0 };
  }

  const cx = width / 2;
  const cy = height / 2;
  const rx = width * 0.26;
  const ry = height * 0.34;

  let ovalPixels = 0;
  let skinPixels = 0;
  let lumaSum = 0;
  let edgeSum = 0;
  let edgeCount = 0;

  let centerR = 0;
  let centerG = 0;
  let centerB = 0;

  let borderPixels = 0;
  let borderR = 0;
  let borderG = 0;
  let borderB = 0;

  for (let y = 0; y < height; y += 1) {
    let prevLuma = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      const normX = (x - cx) / rx;
      const normY = (y - cy) / ry;
      const inOval = normX * normX + normY * normY <= 1;

      if (inOval) {
        ovalPixels += 1;
        lumaSum += luma;
        centerR += r;
        centerG += g;
        centerB += b;

        if (x > 0) {
          edgeSum += Math.abs(luma - prevLuma);
          edgeCount += 1;
        }

        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (
          luma > 42 &&
          cb >= 75 &&
          cb <= 135 &&
          cr >= 132 &&
          cr <= 180 &&
          r > b
        ) {
          skinPixels += 1;
        }
      } else if (x < width * 0.14 || x > width * 0.86) {
        borderPixels += 1;
        borderR += r;
        borderG += g;
        borderB += b;
      }

      prevLuma = luma;
    }
  }

  if (ovalPixels === 0) {
    return { inFrame: false, reason: "empty", skinRatio: 0, avgLuma: 0, avgEdge: 0 };
  }

  const avgLuma = lumaSum / ovalPixels;
  const avgEdge = edgeCount > 0 ? edgeSum / edgeCount : 0;
  const skinRatio = skinPixels / ovalPixels;

  let borderDiff = 0;
  if (borderPixels > 0) {
    const dr = centerR / ovalPixels - borderR / borderPixels;
    const dg = centerG / ovalPixels - borderG / borderPixels;
    const db = centerB / ovalPixels - borderB / borderPixels;
    borderDiff = Math.sqrt(dr * dr + dg * dg + db * db);
  }

  if (avgLuma < 32) {
    return { inFrame: false, reason: "too-dark", skinRatio, avgLuma, avgEdge };
  }
  if (avgLuma > 246) {
    return { inFrame: false, reason: "overexposed", skinRatio, avgLuma, avgEdge };
  }
  if (avgEdge < 3.8) {
    return { inFrame: false, reason: "no-detail", skinRatio, avgLuma, avgEdge };
  }

  const hasSubject =
    skinRatio >= 0.08 ||
    (skinRatio >= 0.035 && borderDiff >= 24 && avgEdge >= 6);

  return {
    inFrame: hasSubject,
    reason: hasSubject ? "in-frame" : "position-face",
    skinRatio,
    avgLuma,
    avgEdge,
  };
}

export function isFaceBoxCentered(box, videoWidth, videoHeight) {
  if (!box || !videoWidth || !videoHeight) return false;
  const centerX = (box.x + box.width / 2) / videoWidth;
  const centerY = (box.y + box.height / 2) / videoHeight;
  const widthRatio = box.width / videoWidth;

  return (
    centerX >= 0.24 &&
    centerX <= 0.76 &&
    centerY >= 0.14 &&
    centerY <= 0.84 &&
    widthRatio >= 0.13
  );
}
