// Картинки с компьютера мастера → в мир (data:-адреса): на Sqyre файлы мира по прямой ссылке не отдаются.

/** Файл → уменьшенная картинка data:image/webp (по высоте не больше 300 px). */
export async function fileToDataUrl(file, maxH = 300) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxH / bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return canvas.toDataURL("image/webp", 0.82);
}

/**
 * Системное окно выбора файлов, созданное прямо из кода (без окна Foundry, которое может срезать multiple).
 * directory: true — выбрать папку целиком. Отмена — пустой список.
 */
export function pickFiles({ directory = false, multiple = true } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = multiple;
    if (directory) input.webkitdirectory = true;
    input.style.display = "none";
    document.body.append(input);
    const done = (files) => { input.remove(); resolve(files); };
    input.addEventListener("change", () => done([...(input.files ?? [])].filter((f) => f.type.startsWith("image/") || /\.(webp|png|jpe?g|gif|avif)$/i.test(f.name))));
    input.addEventListener("cancel", () => done([]));
    input.click();
  });
}
