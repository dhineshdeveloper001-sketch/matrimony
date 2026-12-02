import fs from 'fs/promises';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { ValidationError } from '../utils/errors.js';

if (env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

const IMAGE_SIGNATURES = {
  jpeg: [0xff, 0xd8, 0xff],
  png: [0x89, 0x50, 0x4e, 0x47],
  webpRiff: [0x52, 0x49, 0x46, 0x46],
};

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46]; // %PDF

export function detectFileType(buffer) {
  if (!buffer || buffer.length < 12) return null;

  if (IMAGE_SIGNATURES.jpeg.every((b, i) => buffer[i] === b)) {
    return { ext: 'jpg', mime: 'image/jpeg', isImage: true };
  }
  if (IMAGE_SIGNATURES.png.every((b, i) => buffer[i] === b)) {
    return { ext: 'png', mime: 'image/png', isImage: true };
  }
  if (
    IMAGE_SIGNATURES.webpRiff.every((b, i) => buffer[i] === b) &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp', isImage: true };
  }
  if (PDF_SIGNATURE.every((b, i) => buffer[i] === b)) {
    return { ext: 'pdf', mime: 'application/pdf', isImage: false };
  }
  return null;
}

export async function saveProfilePhoto(file) {
  if (!file || !file.buffer) {
    throw new ValidationError('No image file provided.');
  }

  const detected = detectFileType(file.buffer);
  if (!detected || !detected.isImage) {
    throw new ValidationError('Invalid image file. Only genuine JPG, JPEG, PNG, or WEBP files are allowed.');
  }

  if (env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
    const base64 = `data:${detected.mime};base64,${file.buffer.toString('base64')}`;
    const result = await cloudinary.uploader.upload(base64, {
      folder: 'christian_matrimony/profiles',
      resource_type: 'image',
    });
    return { url: result.secure_url, publicId: result.public_id };
  }

  await fs.mkdir(env.publicUploadDir, { recursive: true });
  const fileName = `${uuidv4()}.${detected.ext}`;
  const fullPath = path.join(env.publicUploadDir, fileName);
  await fs.writeFile(fullPath, file.buffer);

  return {
    url: `/uploads/public/${fileName}`,
    publicId: fileName,
  };
}

export async function deleteProfilePhotoAsset(publicId) {
  if (!publicId) return;
  if (env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
    await cloudinary.uploader.destroy(publicId).catch(() => {});
    return;
  }
  const baseDir = path.resolve(env.publicUploadDir);
  const filePath = path.resolve(baseDir, path.basename(publicId));
  if (filePath.startsWith(baseDir + path.sep)) {
    await fs.unlink(filePath).catch(() => {});
  }
}

export async function savePrivateDocument(file) {
  if (!file || !file.buffer) {
    throw new ValidationError('No document file provided.');
  }

  const detected = detectFileType(file.buffer);
  if (!detected) {
    throw new ValidationError('Invalid file content. Only JPG, PNG, WEBP, or PDF files are accepted.');
  }

  await fs.mkdir(env.privateUploadDir, { recursive: true });
  const safeFileName = `${uuidv4()}.${detected.ext}`;
  const fullPath = path.join(env.privateUploadDir, safeFileName);
  await fs.writeFile(fullPath, file.buffer);

  return {
    fileName: file.originalname || safeFileName,
    storagePath: safeFileName,
    mimeType: detected.mime,
    fileSize: file.buffer.length,
  };
}
