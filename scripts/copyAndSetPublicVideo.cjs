const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

async function main() {
  try {
    const downloads = path.join(process.env.USERPROFILE, 'Downloads');
    const files = fs.readdirSync(downloads)
      .filter(f => f.toLowerCase().endsWith('.mp4'))
      .map(f => ({ name: f, mtime: fs.statSync(path.join(downloads, f)).mtime }))
      .sort((a, b) => b.mtime - a.mtime);

    if (!files.length) {
      console.error('No .mp4 files found in Downloads');
      process.exitCode = 2;
      return;
    }

    const latest = files[0].name;
    const src = path.join(downloads, latest);
    const destDir = path.join(__dirname, '..', 'public');
    const dest = path.join(destDir, 'display-video.mp4');

    fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(src, dest);
    console.log('Copied', src, 'to', dest);

    // initialize admin
    const keyPath = path.resolve('c:/Users/christoper/Downloads/queuing-system-60e77-8287385b2fed.json');
    const serviceAccount = require(keyPath);
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

    const db = admin.firestore();
    const docRef = db.collection('system_settings').doc('display_video');

    // Use a root-relative URL so the dev server serves the file
    const url = '/display-video.mp4';
    await docRef.set({ url, storagePath: null }, { merge: true });
    console.log('Set Firestore display_video.url to', url);
  } catch (err) {
    console.error('Error:', err);
    process.exitCode = 1;
  }
}

main();
