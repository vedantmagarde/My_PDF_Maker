
export function formatBytes(bytes, decimals = 1) {
  if (bytes === 0 || !bytes) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function naturalSort(items, direction = 'asc') {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  return [...items].sort((a, b) => {
    const res = collator.compare(a.filename, b.filename);
    return direction === 'asc' ? res : -res;
  });
}

export function sortByUploadOrder(items, direction = 'asc') {
  return [...items].sort((a, b) => {
    const seqA = a.uploadSeq ?? a.uploadedAt ?? 0;
    const seqB = b.uploadSeq ?? b.uploadedAt ?? 0;
    return direction === 'asc' ? seqA - seqB : seqB - seqA;
  });
}

export function sortByDate(items, direction = 'desc') {
  return [...items].sort((a, b) => {
    const timeA = a.uploadedAt || 0;
    const timeB = b.uploadedAt || 0;
    if (timeA === timeB) {
      const seqA = a.uploadSeq ?? 0;
      const seqB = b.uploadSeq ?? 0;
      return direction === 'desc' ? seqB - seqA : seqA - seqB;
    }
    return direction === 'desc' ? timeB - timeA : timeA - timeB;
  });
}

export function sortBySize(items, direction = 'desc') {
  return [...items].sort((a, b) => {
    const sizeA = a.size || 0;
    const sizeB = b.size || 0;
    return direction === 'desc' ? sizeB - sizeA : sizeA - sizeB;
  });
}

export function checkPasswordStrength(password) {
  if (!password) return { score: 0, label: 'Empty', color: 'bg-slate-700' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  switch (score) {
    case 1:
      return { score: 1, label: 'Very Weak', color: 'bg-red-500' };
    case 2:
      return { score: 2, label: 'Weak', color: 'bg-amber-500' };
    case 3:
      return { score: 3, label: 'Medium', color: 'bg-yellow-500' };
    case 4:
      return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
    case 5:
      return { score: 5, label: 'Very Strong', color: 'bg-emerald-400' };
    default:
      return { score: 0, label: 'Very Weak', color: 'bg-red-600' };
  }
}

export function estimatePdfSize(images, qualityMode, quality, dpi) {
  if (!images || images.length === 0) return 0;
  const totalOriginalBytes = images.reduce((acc, img) => acc + (img.size || 0), 0);

  if (qualityMode === 'original') {
    return Math.round(totalOriginalBytes * 1.02 + images.length * 5120);
  }

  let dpiRatio = 1.0;
  if (dpi === '300') dpiRatio = 0.85;
  else if (dpi === '150') dpiRatio = 0.45;
  else if (dpi === '96') dpiRatio = 0.25;

  const qualityRatio = Math.max(0.1, (parseInt(quality, 10) || 85) / 100);
  const estimated = totalOriginalBytes * dpiRatio * (0.15 + qualityRatio * 0.7) + images.length * 4096;
  return Math.round(estimated);
}
