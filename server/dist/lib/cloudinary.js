"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isCloudinaryConfigured = isCloudinaryConfigured;
exports.uploadAvatarImage = uploadAvatarImage;
exports.deleteAvatarImage = deleteAvatarImage;
exports.uploadImage = uploadImage;
const cloudinary_1 = require("cloudinary");
const env_1 = require("./env");
cloudinary_1.v2.config({
    cloud_name: env_1.env.CLOUDINARY_CLOUD_NAME,
    api_key: env_1.env.CLOUDINARY_API_KEY,
    api_secret: env_1.env.CLOUDINARY_API_SECRET,
    secure: true,
});
function isCloudinaryConfigured() {
    return Boolean(env_1.env.CLOUDINARY_CLOUD_NAME && env_1.env.CLOUDINARY_API_KEY && env_1.env.CLOUDINARY_API_SECRET);
}
const AVATAR_FOLDER = "circuvo/avatars";
function uploadAvatarImage(buffer, userId) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary_1.v2.uploader.upload_stream({
            public_id: userId,
            folder: AVATAR_FOLDER,
            overwrite: true,
            invalidate: true,
            resource_type: "image",
            format: "webp",
            transformation: [
                { width: 512, height: 512, crop: "fill", gravity: "face" }
            ],
        }, (err, result) => {
            if (err || !result) {
                reject(err ?? new Error("Cloudinary upload returned no result"));
                return;
            }
            resolve({ publicId: `${result.public_id}?v=${result.version}` });
        });
        stream.end(buffer);
    });
}
async function deleteAvatarImage(publicId) {
    const cleanId = publicId.split("?")[0];
    await cloudinary_1.v2.uploader.destroy(cleanId, { resource_type: "image" });
}
function uploadImage(buffer, folder) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary_1.v2.uploader.upload_stream({
            folder,
            resource_type: "image",
        }, (err, result) => {
            if (err || !result) {
                reject(err ?? new Error("Cloudinary upload returned no result"));
                return;
            }
            resolve({ url: result.secure_url });
        });
        stream.end(buffer);
    });
}
