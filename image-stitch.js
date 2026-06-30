async function stitchScrollStrips(shots, target, quality) {
  const vw = target.viewportWidth;
  const maxScrollTop = target.maxScrollTop ?? Math.max(0, target.scrollHeight - target.clientHeight);
  const contentHeight = target.clientHeight + maxScrollTop;
  const firstBmp = await base64ToBitmap(shots[0].data);
  const ratio = firstBmp.width / vw;

  const bottomFixed = Math.max(0, target.viewportHeight - target.top - target.height);
  const totalCssHeight = target.top + contentHeight + bottomFixed;
  const canvasW = firstBmp.width;
  const canvasH = Math.min(Math.round(totalCssHeight * ratio), 32000);

  const canvas = new OffscreenCanvas(canvasW, canvasH);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);

  const cropLeft = Math.max(0, Math.round(target.left * ratio));
  const cropTop = Math.round(target.top * ratio);
  const cropW = Math.min(Math.round(target.width * ratio), canvasW - cropLeft);
  const stripCssH = target.clientHeight;

  ctx.drawImage(
    firstBmp,
    0,
    0,
    Math.min(canvasW, firstBmp.width),
    Math.min(canvasH, firstBmp.height)
  );
  firstBmp.close?.();

  for (let i = 1; i < shots.length; i++) {
    const bmp = await base64ToBitmap(shots[i].data);
    const stripPx = Math.round(stripCssH * ratio);
    const destY = Math.round((target.top + shots[i].scrollTop) * ratio);
    const drawH = Math.min(stripPx, canvasH - destY, bmp.height - cropTop);

    if (drawH > 0 && destY >= 0 && destY < canvasH) {
      ctx.drawImage(bmp, cropLeft, cropTop, cropW, drawH, cropLeft, destY, cropW, drawH);
    }
    bmp.close?.();
  }

  const jpegQuality = Math.min(1, Math.max(0.5, (quality || 90) / 100));
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: jpegQuality });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);

  return { data: btoa(binary), width: vw, height: totalCssHeight };
}

async function stitchVerticalCaptures(shots, viewportWidth, totalDocHeight, quality) {
  const firstBmp = await base64ToBitmap(shots[0].data);
  const ratio = firstBmp.width / viewportWidth;
  const canvasW = firstBmp.width;
  const canvasH = Math.min(Math.round(totalDocHeight * ratio), 32000);

  const canvas = new OffscreenCanvas(canvasW, canvasH);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);

  for (let i = 0; i < shots.length; i++) {
    const bmp = i === 0 ? firstBmp : await base64ToBitmap(shots[i].data);
    const destY = Math.round(shots[i].scrollY * ratio);

    if (i === 0) {
      ctx.drawImage(bmp, 0, 0, bmp.width, Math.min(bmp.height, canvasH));
    } else {
      const prevY = Math.round(shots[i - 1].scrollY * ratio);
      const stepPx = destY - prevY;
      const srcY = Math.max(0, bmp.height - stepPx);
      const drawH = Math.min(stepPx, canvasH - destY, bmp.height - srcY);
      if (drawH > 0) {
        ctx.drawImage(bmp, 0, srcY, bmp.width, drawH, 0, destY, bmp.width, drawH);
      }
      bmp.close?.();
    }
  }
  firstBmp.close?.();

  const jpegQuality = Math.min(1, Math.max(0.5, (quality || 90) / 100));
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: jpegQuality });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);

  return { data: btoa(binary), width: viewportWidth, height: totalDocHeight };
}

async function base64ToBitmap(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
}

async function isMostlyUniform(base64, mode) {
  try {
    const bmp = await base64ToBitmap(base64);
    if (bmp.width < 10 || bmp.height < 10) {
      bmp.close?.();
      return true;
    }
    const w = Math.min(120, bmp.width);
    const h = Math.min(120, bmp.height);
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
    const { data } = canvas.getContext("2d").getImageData(0, 0, w, h);
    bmp.close?.();
    let uniform = 0;
    const pixels = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const sum = data[i] + data[i + 1] + data[i + 2];
      if (mode === "dark" && sum < 45) uniform++;
      if (mode === "light" && sum > 740) uniform++;
    }
    return uniform / pixels > 0.92;
  } catch {
    return mode === "light";
  }
}

async function isMostlyBlack(base64) {
  return isMostlyUniform(base64, "dark");
}

function buildScrollPositions(viewportSize, contentSize) {
  if (contentSize <= viewportSize + 5) return [0];
  const positions = [0];
  const step = Math.max(1, Math.floor(viewportSize * 0.88));
  for (let pos = step; pos < contentSize - viewportSize; pos += step) {
    positions.push(pos);
  }
  positions.push(Math.max(0, contentSize - viewportSize));
  return [...new Set(positions)].sort((a, b) => a - b).slice(0, 80);
}

function buildInnerScrollPositions(clientHeight, maxScrollTop) {
  if (maxScrollTop <= 5) return [0];
  const positions = [0];
  const step = Math.max(1, Math.floor(clientHeight * 0.88));
  for (let pos = step; pos < maxScrollTop; pos += step) {
    positions.push(pos);
  }
  positions.push(maxScrollTop);
  return [...new Set(positions)].sort((a, b) => a - b).slice(0, 80);
}

if (typeof self !== "undefined") {
  self.isMostlyBlack = isMostlyBlack;
  self.buildScrollPositions = buildScrollPositions;
  self.buildInnerScrollPositions = buildInnerScrollPositions;
  self.stitchVerticalCaptures = stitchVerticalCaptures;
  self.stitchScrollStrips = stitchScrollStrips;
}
