import { MAX_PROFILE_PHOTO_LENGTH } from "./profile-validation";

export function pickProfilePhoto(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.hidden = true;
    input.addEventListener("cancel", () => {
      input.remove();
      resolve(null);
    }, { once: true });
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) {
        resolve(null);
        return;
      }
      void resizePhoto(file).then(resolve, reject);
    }, { once: true });
    document.body.append(input);
    input.click();
  });
}

async function resizePhoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(cropSize, 224);
    const context = canvas.getContext("2d");
    if (!context || !cropSize) throw new Error("Invalid photo");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image, (image.naturalWidth - cropSize) / 2, (image.naturalHeight - cropSize) / 2,
      cropSize, cropSize, 0, 0, canvas.width, canvas.height,
    );
    for (const quality of [0.75, 0.45, 0.25]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= MAX_PROFILE_PHOTO_LENGTH) return photo;
    }
    throw new Error("Photo exceeds the size limit");
  } finally {
    URL.revokeObjectURL(url);
  }
}
