const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const AppError = require('../utils/appError');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
const MAX_FILE_SIZE = 3 * 1024 * 1024;
const TYPES = {
  '.jpg': { mime: 'image/jpeg', extension: '.jpg' },
  '.jpeg': { mime: 'image/jpeg', extension: '.jpg' },
  '.png': { mime: 'image/png', extension: '.png' },
  '.webp': { mime: 'image/webp', extension: '.webp' },
};

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 12, parts: 13, fieldSize: 100 * 1024 },
  fileFilter(req, file, callback) {
    const type = TYPES[path.extname(file.originalname).toLowerCase()];
    if (!type || type.mime !== file.mimetype) {
      return callback(new AppError('Upload a JPG, PNG, or WebP image.', 400, {
        image: 'Supported image types are JPG, PNG, and WebP.',
      }));
    }
    file.validatedExtension = type.extension;
    callback(null, true);
  },
});

function hasValidSignature(file) {
  const bytes = file.buffer;
  if (file.mimetype === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.mimetype === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

function validateSignature(req, res, next) {
  if (!req.file || hasValidSignature(req.file)) return next();
  next(new AppError('The uploaded file is not a valid image.', 400, {
    image: 'The file contents do not match a supported image format.',
  }));
}

async function store(file) {
  const filename = `${crypto.randomBytes(16).toString('hex')}${file.validatedExtension}`;
  const filePath = path.join(UPLOAD_DIR, filename);
  await fs.promises.writeFile(filePath, file.buffer, { flag: 'wx' });
  return { path: filePath, url: `/uploads/${filename}` };
}

async function remove(filePath) {
  try {
    await fs.promises.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Could not remove an unused event image:', err.message);
    }
  }
}

module.exports = { single: upload.single('image'), validateSignature, store, remove, uploadDir: UPLOAD_DIR };
