import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import { JPEG_PHOTO_PREFIX, MAX_PROFILE_PHOTO_LENGTH } from "./profile-validation";

export async function pickProfilePhoto(): Promise<string | null> {
  const selection = await launchImageLibraryAsync({ mediaTypes: ["images"] });
  if (selection.canceled) return null;

  const { uri, width, height } = selection.assets[0];
  const manipulator = ImageManipulator.manipulate(uri);
  try {
    const cropSize = Math.min(width, height);
    if (cropSize > 0) {
      manipulator.crop({
        originX: Math.floor((width - cropSize) / 2),
        originY: Math.floor((height - cropSize) / 2),
        width: cropSize,
        height: cropSize,
      }).resize({ width: Math.min(cropSize, 224) });
    } else {
      manipulator.resize({ width: 224 });
    }
    const image = await manipulator.renderAsync();
    try {
      for (const compress of [0.75, 0.45, 0.25]) {
        const result = await image.saveAsync({ format: SaveFormat.JPEG, base64: true, compress });
        if (!result.base64) continue;
        const photo = JPEG_PHOTO_PREFIX + result.base64;
        if (photo.length <= MAX_PROFILE_PHOTO_LENGTH) return photo;
      }
      throw new Error("Photo exceeds the size limit");
    } finally {
      image.release();
    }
  } finally {
    manipulator.release();
  }
}
